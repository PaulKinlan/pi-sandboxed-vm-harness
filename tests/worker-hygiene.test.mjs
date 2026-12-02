import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import worker, { MAIN_CSP_HEADER } from "../src/worker.ts";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");

function createMockEnv() {
  return {
    ASSETS: {
      async fetch(request) {
        const url = new URL(request.url);
        if (url.pathname === "/index.html") {
          return new Response("<!DOCTYPE html><html><title>Test</title></html>", {
            status: 200,
            headers: {
              "Content-Type": "text/html; charset=utf-8",
              "X-Frame-Options": "DENY",
            },
          });
        }
        if (url.pathname === "/styles.css") {
          return new Response("body {}", {
            status: 200,
            headers: { "Content-Type": "text/css; charset=utf-8" },
          });
        }
        if (url.pathname.endsWith(".js")) {
          return new Response("export {};", {
            status: 200,
            headers: { "Content-Type": "application/javascript; charset=utf-8" },
          });
        }
        return new Response("Not Found", { status: 404 });
      },
    },
  };
}

describe("Cloudflare Worker CSP, routing & API hygiene", () => {
  it("serves / with exact strict CSP, no X-Frame-Options, and Cache-Control: no-cache", async () => {
    const env = createMockEnv();
    const res = await worker.fetch(
      new Request("https://pi-sandboxed-vm-harness.kinlan-test.workers.dev/"),
      env
    );
    assert.equal(res.status, 200);
    assert.equal(res.headers.get("Content-Security-Policy"), MAIN_CSP_HEADER);
    assert.equal(res.headers.get("X-Frame-Options"), null);
    assert.equal(res.headers.get("Cache-Control"), "no-cache");
    assert.equal(res.headers.get("X-Content-Type-Options"), "nosniff");
    assert.equal(res.headers.get("Referrer-Policy"), "no-referrer");
    assert.ok(!MAIN_CSP_HEADER.includes("'unsafe-inline'"));
    assert.ok(MAIN_CSP_HEADER.includes("'wasm-unsafe-eval'"));
    assert.ok(MAIN_CSP_HEADER.includes("worker-src 'self' blob:"));
    assert.ok(MAIN_CSP_HEADER.includes("https://llmchannel.dev"));
  });

  it("keeps /vendor/* out of wrangler.jsonc run_worker_first and configures immutable public/_headers", () => {
    const wranglerText = fs.readFileSync(path.join(root, "wrangler.jsonc"), "utf8");
    const wranglerConfig = JSON.parse(wranglerText);
    const rwf = wranglerConfig.assets.run_worker_first;
    assert.ok(Array.isArray(rwf));
    assert.equal(
      rwf.some((p) => p.includes("vendor")),
      false,
      "run_worker_first must not intercept /vendor/*"
    );

    const headersText = fs.readFileSync(path.join(root, "public/_headers"), "utf8");
    assert.match(headersText, /\/vendor\/unkernel\/\*/);
    assert.match(headersText, /Cache-Control:\s*public, max-age=31536000, immutable/);
    assert.match(headersText, /X-Content-Type-Options:\s*nosniff/);
  });

  it("serves /api/health and /api/seeded-project with no-store JSON", async () => {
    const env = createMockEnv();
    const health = await worker.fetch(
      new Request("https://pi-sandboxed-vm-harness.kinlan-test.workers.dev/api/health"),
      env
    );
    assert.equal(health.status, 200);
    assert.equal(health.headers.get("Cache-Control"), "no-store");
    const hJson = await health.json();
    assert.equal(hJson.ok, true);
    assert.equal(hJson.guestMemoryMiB, 112);

    const seeded = await worker.fetch(
      new Request("https://pi-sandboxed-vm-harness.kinlan-test.workers.dev/api/seeded-project"),
      env
    );
    assert.equal(seeded.status, 200);
    const sJson = await seeded.json();
    assert.equal(sJson.mountPoint, "/work");
    assert.ok(sJson.files["calc.awk"]);
  });

  it("sets Cache-Control: no-cache on app.js, pi-vm-worker.js, styles.css, and /lib/*.js", async () => {
    const env = createMockEnv();
    for (const p of ["/styles.css", "/app.js", "/pi-vm-worker.js", "/lib/pi-tools.js"]) {
      const res = await worker.fetch(
        new Request(`https://pi-sandboxed-vm-harness.kinlan-test.workers.dev${p}`),
        env
      );
      assert.equal(res.status, 200, `Expected 200 for ${p}`);
      assert.equal(res.headers.get("Cache-Control"), "no-cache", `Expected no-cache on ${p}`);
    }
  });
});

describe("HTML, CSS, JS & tone hygiene checks", () => {
  const html = fs.readFileSync(path.join(root, "public/index.html"), "utf8");
  const css = fs.readFileSync(path.join(root, "public/styles.css"), "utf8");
  const appJs = fs.readFileSync(path.join(root, "public/app.js"), "utf8");
  const workerJs = fs.readFileSync(path.join(root, "public/pi-vm-worker.js"), "utf8");
  const toolsJs = fs.readFileSync(path.join(root, "public/lib/pi-tools.js"), "utf8");
  const readme = fs.readFileSync(path.join(root, "README.md"), "utf8");

  it("contains zero innerHTML, eval, inline event handlers, or forbidden CSS word-breaking rules", () => {
    for (const [label, src] of [
      ["public/index.html", html],
      ["public/app.js", appJs],
      ["public/pi-vm-worker.js", workerJs],
      ["public/lib/pi-tools.js", toolsJs],
    ]) {
      assert.equal(/\binnerHTML\b/.test(src), false, `Forbidden innerHTML in ${label}`);
      assert.equal(/\beval\s*\(/.test(src), false, `Forbidden eval() in ${label}`);
    }
    assert.equal(/\son[a-z]+\s*=/i.test(html), false, "Forbidden inline on*= handler in index.html");
    assert.equal(/overflow-wrap\s*:\s*anywhere/i.test(css), false, "Forbidden overflow-wrap: anywhere");
    assert.equal(/word-break\s*:\s*break-all/i.test(css), false, "Forbidden word-break: break-all");
  });

  it("includes required layout, dark mode, embed bridge, container query, table wrap, and glossary panel", () => {
    assert.match(css, /th\s*\{[^}]*white-space:\s*nowrap/s);
    assert.match(css, /\.table-wrap\s*\{/);
    assert.match(css, /@container\s+arch-diagram\s*\(min-width:\s*960px\)/);
    assert.match(css, /#1c1a17/i);
    assert.match(appJs, /ResizeObserver/);
    assert.match(appJs, /aifocus:lab-height/);
    assert.match(html, /<details\s+class="glossary-panel">/);
    assert.match(html, /id="live-demo"/);
  });

  it("contains zero anthropomorphizing terms across all authored files", () => {
    const banned = /\b(thinks|believes|knows|understands|wants|learns|remembers)\b/i;
    for (const [label, src] of [
      ["public/index.html", html],
      ["public/styles.css", css],
      ["public/app.js", appJs],
      ["public/pi-vm-worker.js", workerJs],
      ["public/lib/pi-tools.js", toolsJs],
      ["README.md", readme],
    ]) {
      const m = src.match(banned);
      assert.equal(m, null, `Found banned term "${m?.[0]}" in ${label}`);
    }
  });
});
