import { copyFileSync, mkdirSync, statSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(__dirname, "..");

export const UNKERNEL_VERSION = "0.3.0-261202-b033dc7";
const srcBase = resolve(rootDir, "node_modules/unkernel/dist");
const destBase = resolve(rootDir, `public/vendor/unkernel/${UNKERNEL_VERSION}`);

const FILES_TO_COPY = [
  "web.mjs",
  "unkernel.wasm",
  "_chunks/core.mjs",
  "_chunks/rolldown-runtime.mjs",
];

for (const relPath of FILES_TO_COPY) {
  const srcPath = resolve(srcBase, relPath);
  const destPath = resolve(destBase, relPath);
  mkdirSync(dirname(destPath), { recursive: true });
  copyFileSync(srcPath, destPath);
  const size = statSync(destPath).size;
  console.log(`copied ${relPath} (${(size / 1024).toFixed(1)} KiB)`);
}
