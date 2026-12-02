import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  SEEDED_PROJECT_FILES,
  PI_CORE_TOOLS,
  VERIFIED_EXTENSION_SOURCE,
  TAMPERED_EXTENSION_SOURCE,
  PINNED_EXTENSION_SHA256,
  COMPATIBILITY_MATRIX,
  resolveWorkPath,
  applySurgicalEdit,
  computeSha256Hex,
  computeWorkspaceDigest,
  verifyPinnedExtension,
  scanEnvForSecrets,
  SessionTree,
  getScriptedPiAction,
  parseModelAction,
} from "../public/lib/pi-tools.js";

describe("pi-tools path guard & surgical edit", () => {
  it("normalizes valid /work relative and absolute paths", () => {
    const a = resolveWorkPath("calc.awk");
    assert.equal(a.ok, true);
    if (a.ok) {
      assert.equal(a.guestPath, "/work/calc.awk");
      assert.equal(a.relPath, "calc.awk");
    }

    const b = resolveWorkPath("/work/sub/file.txt");
    assert.equal(b.ok, true);
    if (b.ok) {
      assert.equal(b.guestPath, "/work/sub/file.txt");
      assert.equal(b.relPath, "sub/file.txt");
    }
  });

  it("blocks traversal, absolute paths outside /work, and null bytes", () => {
    for (const bad of [
      "/etc/shadow",
      "/root/.ssh/id_rsa",
      "/work/../../etc/shadow",
      "../secret.env",
      "/work",
      "calc.awk\0.txt",
      "",
    ]) {
      const res = resolveWorkPath(bad);
      assert.equal(res.ok, false, `Expected ${JSON.stringify(bad)} to be blocked`);
    }
  });

  it("applies exact unique surgical edit with unified diff preview", () => {
    const patch = applySurgicalEdit(
      SEEDED_PROJECT_FILES["calc.awk"],
      '  if (tier == "bulk" && qty > 5) {',
      '  if (tier == "bulk" && qty >= 5) {'
    );
    assert.equal(patch.ok, true);
    if (patch.ok) {
      assert.match(patch.diff, /^@@ -\d+,1 \+\d+,1 @@/m);
      assert.match(patch.diff, /-  if \(tier == "bulk" && qty > 5\) \{/);
      assert.match(patch.diff, /\+  if \(tier == "bulk" && qty >= 5\) \{/);
      assert.ok(patch.content.includes("qty >= 5"));
    }
  });

  it("rejects missing or ambiguous surgical edits", () => {
    const missing = applySurgicalEdit("hello world\n", "missing", "new");
    assert.equal(missing.ok, false);
    if (!missing.ok) assert.equal(missing.code, "MATCH_NOT_FOUND");

    const ambiguous = applySurgicalEdit("foo\nfoo\n", "foo", "bar");
    assert.equal(ambiguous.ok, false);
    if (!ambiguous.ok) assert.equal(ambiguous.code, "AMBIGUOUS_MATCH");
  });
});

describe("SessionTree branching & rewind", () => {
  it("tracks parent-child lineage, branches from earlier nodes, and rewinds cleanly", () => {
    const tree = new SessionTree({ workspaceSha256: "abc123" });
    const n2 = tree.append({
      kind: "tool_result",
      label: "read(/work/calc.awk)",
      summary: "read calc.awk",
      payload: { tool: "read", path: "/work/calc.awk", ok: true },
    });
    const n3 = tree.append({
      kind: "tool_result",
      label: "bash(sh /work/run-tests.sh)",
      summary: "FAIL",
      payload: { tool: "bash", command: "sh /work/run-tests.sh", exitCode: 1, ok: false },
    });

    assert.equal(tree.getActivePath().map((n) => n.id).join("->"), `n1->${n2.id}->${n3.id}`);

    const br = tree.branchFrom(n2.id, "experiment-a");
    assert.equal(br.ok, true);
    const n4 = tree.append({
      kind: "tool_result",
      label: "bash(cat /work/data.csv)",
      summary: "inspected csv",
      payload: { tool: "bash", command: "cat /work/data.csv", exitCode: 0, ok: true },
    });
    assert.equal(n4.parentId, n2.id);
    assert.equal(n4.branch, "experiment-a");
    assert.equal(tree.getChildren(n2.id).length, 2);

    const rw = tree.rewindTo(n3.id);
    assert.equal(rw.ok, true);
    assert.equal(tree.activeNodeId, n3.id);
    assert.equal(tree.activeBranch, "main");
  });
});

describe("Digest-pinned extension integrity & workspace hashing", () => {
  it("accepts verified csv_audit extension and rejects 1-byte tampered copy", async () => {
    const clean = await verifyPinnedExtension({
      name: "csv_audit",
      source: VERIFIED_EXTENSION_SOURCE,
      expectedSha256: PINNED_EXTENSION_SHA256,
      referenceSource: VERIFIED_EXTENSION_SOURCE,
    });
    assert.equal(clean.ok, true);
    assert.equal(clean.verdict, "VERIFIED_REGISTERED");
    assert.equal(clean.actualSha256, PINNED_EXTENSION_SHA256);

    const tampered = await verifyPinnedExtension({
      name: "csv_audit",
      source: TAMPERED_EXTENSION_SOURCE,
      expectedSha256: PINNED_EXTENSION_SHA256,
      referenceSource: VERIFIED_EXTENSION_SOURCE,
    });
    assert.equal(tampered.ok, false);
    assert.equal(tampered.verdict, "REJECTED_DIGEST_MISMATCH");
    assert.notEqual(tampered.firstDiffOffset, null);
    assert.match(tampered.diffDetail, /Tampered byte at offset \d+/);
  });

  it("computes deterministic workspace digests regardless of object key order", async () => {
    const d1 = await computeWorkspaceDigest({
      "b.txt": "beta",
      "a.txt": "alpha",
    });
    const d2 = await computeWorkspaceDigest({
      "a.txt": "alpha",
      "b.txt": "beta",
    });
    assert.equal(d1.sha256, d2.sha256);
    assert.equal(d1.fileCount, 2);
    assert.equal((await computeSha256Hex("abc")).length, 64);
  });
});

describe("Scripted Pi loop, model action parsing & env scanner", () => {
  it("drives read -> bash(FAIL) -> edit -> bash(PASS) -> done sequence", () => {
    const tree = new SessionTree();
    const s1 = getScriptedPiAction(tree.getActivePath());
    assert.equal(s1.tool, "read");

    tree.append({
      kind: "tool_result",
      label: "read(/work/calc.awk)",
      summary: "ok",
      payload: { tool: "read", path: "/work/calc.awk", ok: true },
    });
    const s2 = getScriptedPiAction(tree.getActivePath());
    assert.equal(s2.tool, "bash");

    tree.append({
      kind: "tool_result",
      label: "bash(sh /work/run-tests.sh)",
      summary: "fail",
      payload: { tool: "bash", command: "sh /work/run-tests.sh", exitCode: 1, ok: false },
    });
    const s3 = getScriptedPiAction(tree.getActivePath());
    assert.equal(s3.tool, "edit");

    tree.append({
      kind: "tool_result",
      label: "edit(/work/calc.awk)",
      summary: "patched",
      payload: { tool: "edit", path: "/work/calc.awk", ok: true },
    });
    const s4 = getScriptedPiAction(tree.getActivePath());
    assert.equal(s4.tool, "bash");

    tree.append({
      kind: "tool_result",
      label: "bash(sh /work/run-tests.sh)",
      summary: "pass",
      payload: { tool: "bash", command: "sh /work/run-tests.sh", exitCode: 0, ok: true },
    });
    const s5 = getScriptedPiAction(tree.getActivePath());
    assert.equal(s5.done, true);
  });

  it("parses native tool calls and fenced JSON while rejecting unknown tools", () => {
    assert.equal(PI_CORE_TOOLS.length, 4);
    assert.ok(COMPATIBILITY_MATRIX.length >= 6);

    const nativeCall = parseModelAction({
      toolCalls: [{ name: "read", argumentsRaw: '{"path":"/work/calc.awk"}' }],
    });
    assert.equal(nativeCall.tool, "read");

    const blocked = parseModelAction({
      toolCalls: [{ name: "curl_host", argumentsRaw: "{}" }],
    });
    assert.match(blocked.parseError || "", /disallowed tool/);

    const fenced = parseModelAction({
      content: '```json\n{"tool":"bash","args":{"command":"sh /work/run-tests.sh"}}\n```',
    });
    assert.equal(fenced.tool, "bash");
  });

  it("detects leaked secret env keys and passes clean guest env", () => {
    const clean = scanEnvForSecrets("USER=root\nHOME=/root\nPATH=/bin:/usr/bin\n");
    assert.equal(clean.clean, true);
    assert.equal(clean.matchedSecrets.length, 0);

    const leaked = scanEnvForSecrets("USER=root\nOPENAI_API_KEY=sk-test\n");
    assert.equal(leaked.clean, false);
    assert.deepEqual(leaked.matchedSecrets, ["OPENAI_API_KEY"]);
  });
});
