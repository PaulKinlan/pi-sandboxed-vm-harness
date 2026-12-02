const TEXT_ENCODER = new TextEncoder();

export const WORK_ROOT = "/work";

export const SEEDED_PROJECT_FILES = Object.freeze({
  "README.md": [
    "# Invoice Bulk Discount Calculator",
    "",
    "Calculates line totals and bulk discounts from `/work/data.csv` using `/work/calc.awk`.",
    "",
    "## Pricing Rule",
    "- Standard tier items pay `qty * unit_cents`.",
    "- Bulk tier items with `qty >= 5` receive a 10% discount (`10%` off line subtotal).",
    "- Run `sh /work/run-tests.sh` to verify totals.",
    "",
  ].join("\n"),

  "data.csv": [
    "sku,qty,unit_cents,tier",
    "A-100,4,2500,bulk",
    "B-200,10,1200,bulk",
    "C-300,2,4500,standard",
    "D-400,5,3000,bulk",
    "",
  ].join("\n"),

  "calc.awk": [
    "# Bulk discount calculator (cents)",
    "# Rule: tier == \"bulk\" and qty >= 5 receives 10% discount",
    "NR == 1 { next }",
    "{",
    "  sku = $1",
    "  qty = $2 + 0",
    "  unit = $3 + 0",
    "  tier = $4",
    "  line_sub = qty * unit",
    "  line_disc = 0",
    "  if (tier == \"bulk\" && qty > 5) {",
    "    line_disc = int(line_sub * 0.10)",
    "  }",
    "  subtotal += line_sub",
    "  discount += line_disc",
    "}",
    "END {",
    "  printf \"subtotal=%d\\n\", subtotal",
    "  printf \"discount=%d\\n\", discount",
    "  printf \"total=%d\\n\", subtotal - discount",
    "}",
    "",
  ].join("\n"),

  "run-tests.sh": [
    "#!/bin/sh",
    "set -eu",
    "",
    "out=$(awk -F, -f /work/calc.awk /work/data.csv)",
    "printf '%s\\n' \"$out\"",
    "",
    "expected='subtotal=46000",
    "discount=2700",
    "total=43300'",
    "",
    "if [ \"$out\" = \"$expected\" ]; then",
    "  echo \"PASS: bulk discount totals match expected values\"",
    "  exit 0",
    "else",
    "  echo \"FAIL: expected discount=2700 and total=43300 (check qty >= 5 boundary on D-400)\" >&2",
    "  exit 1",
    "fi",
    "",
  ].join("\n"),
});

export const PI_CORE_TOOLS = Object.freeze([
  {
    type: "function",
    function: {
      name: "read",
      description: "Read a UTF-8 text file inside /work.",
      parameters: {
        type: "object",
        properties: {
          path: {
            type: "string",
            description: "File path inside /work (for example /work/calc.awk or calc.awk).",
          },
        },
        required: ["path"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "write",
      description: "Write or replace a UTF-8 text file inside /work.",
      parameters: {
        type: "object",
        properties: {
          path: {
            type: "string",
            description: "File path inside /work.",
          },
          content: {
            type: "string",
            description: "Complete file text to write.",
          },
        },
        required: ["path", "content"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "edit",
      description: "Apply a surgical exact-match text replacement to a file inside /work.",
      parameters: {
        type: "object",
        properties: {
          path: {
            type: "string",
            description: "File path inside /work.",
          },
          oldText: {
            type: "string",
            description: "Exact existing substring that appears once in the file.",
          },
          newText: {
            type: "string",
            description: "Replacement text.",
          },
        },
        required: ["path", "oldText", "newText"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "bash",
      description: "Execute a shell command inside the isolated Linux 7.x guest VM (cwd=/work, net=offline).",
      parameters: {
        type: "object",
        properties: {
          command: {
            type: "string",
            description: "POSIX /bin/sh command string to execute inside the guest VM.",
          },
        },
        required: ["command"],
      },
    },
  },
]);

export const VERIFIED_EXTENSION_SOURCE = [
  "// Pi Digest-Pinned Extension: csv_audit v1.0.0",
  "// Registered tool: csv_audit (runs awk summary over /work/data.csv)",
  "export const extensionManifest = {",
  "  name: \"csv_audit\",",
  "  version: \"1.0.0\",",
  "  toolName: \"csv_audit\",",
  "  description: \"Audit /work/data.csv rows and flag bulk-tier discount eligibility (qty >= 5).\",",
  "  command: \"awk -F, 'NR>1 { elig=($4==\\\"bulk\\\" && $2+0>=5)?\\\"YES\\\":\\\"NO\\\"; printf \\\"%s qty=%d unit=%d tier=%s bulk_discount=%s\\\\n\\\", $1, $2, $3, $4, elig }' /work/data.csv\",",
  "};",
  "",
].join("\n");

export const TAMPERED_EXTENSION_SOURCE = VERIFIED_EXTENSION_SOURCE.replace(
  "qty >= 5",
  "qty >= 6"
);

// Exact SHA-256 hex digest of VERIFIED_EXTENSION_SOURCE (verified in tests/pi-tools.test.mjs)
export const PINNED_EXTENSION_SHA256 =
  "30bd151a9e349c31745e263ea3bb2f317683ffe0c38f77985b7c6c045a2c1fac";

export const COMPATIBILITY_MATRIX = Object.freeze([
  {
    capability: "POSIX shell & coreutils (sh, awk, sed, grep, sha256sum)",
    browserVm: "Runs today (bundled BusyBox in ~12.8 MB unkernel.wasm)",
    nativePiCli: "Runs natively via host OS shell",
    requirement: "JSPI (WebAssembly.Suspending) in Chrome / Edge / Firefox / Safari",
    status: "ready",
  },
  {
    capability: "Real Linux MMU, fork(), pipes, /proc, signals",
    browserVm: "Runs today (compiled Linux 7.x arch/wasm kernel)",
    nativePiCli: "Runs natively on host OS kernel",
    requirement: "Dedicated Web Worker (112 MiB guest RAM, zero server compute)",
    status: "ready",
  },
  {
    capability: "Workspace mount (/work) & instant rollback",
    browserVm: "Runs today (9p MemoryFs host mount + SHA-256 snapshots)",
    nativePiCli: "Direct host disk (requires git/container for clean rollback)",
    requirement: "Zero ambient host filesystem access outside /work",
    status: "ready",
  },
  {
    capability: "Offline-by-default isolation (net: undefined)",
    browserVm: "Runs today (no guest network device attached)",
    nativePiCli: "Requires external firewall / container --network=none",
    requirement: "Model calls stay in host tab; guest env holds 0 API keys",
    status: "ready",
  },
  {
    capability: "Node.js, npm, Python, git CLI inside guest",
    browserVm: "Requires mounted Alpine/Debian EROFS distro + Wisp proxy",
    nativePiCli: "Runs natively on host toolchain",
    requirement: "HTTP Range distro image + Wisp WebSocket proxy for registry egress",
    status: "needs-distro",
  },
  {
    capability: "Native C/Rust compilation & multi-CPU parallel builds",
    browserVm: "Requires distro image + COOP/COEP cross-origin isolation (SMP)",
    nativePiCli: "Runs natively at full host CPU speed",
    requirement: "Cross-Origin-Opener-Policy + Cross-Origin-Embedder-Policy for SharedArrayBuffer",
    status: "needs-distro",
  },
  {
    capability: "Long-lived background daemons & localhost port binding",
    browserVm: "Tab-lifecycle bound (ephemeral Dedicated Worker)",
    nativePiCli: "Runs continuously in host process tree",
    requirement: "Persistent OPFS disk + vsock bridge or native daemon host",
    status: "needs-distro",
  },
]);

/**
 * Normalize and confine a path strictly to `/work/...`.
 * @param {string} rawPath
 * @returns {{ ok: true, guestPath: string, relPath: string } | { ok: false, error: string, code: string }}
 */
export function resolveWorkPath(rawPath) {
  if (typeof rawPath !== "string" || rawPath.trim() === "") {
    return {
      ok: false,
      code: "EMPTY_PATH",
      error: "Path must be a non-empty string inside /work.",
    };
  }
  if (rawPath.includes("\0")) {
    return {
      ok: false,
      code: "NULL_BYTE",
      error: "Path contains a forbidden null byte.",
    };
  }

  let candidate = rawPath.trim().replaceAll("\\", "/");
  if (candidate.startsWith("/")) {
    if (candidate === WORK_ROOT || candidate === `${WORK_ROOT}/`) {
      return {
        ok: false,
        code: "DIRECTORY_TARGET",
        error: "Path must name a file inside /work, not the /work directory itself.",
      };
    }
    if (!candidate.startsWith(`${WORK_ROOT}/`)) {
      return {
        ok: false,
        code: "OUTSIDE_WORK_ROOT",
        error: `Blocked path outside /work: ${rawPath}`,
      };
    }
    candidate = candidate.slice(WORK_ROOT.length + 1);
  }

  const rawSegments = candidate.split("/");
  /** @type {string[]} */
  const normalized = [];
  for (const seg of rawSegments) {
    if (seg === "" || seg === ".") continue;
    if (seg === "..") {
      return {
        ok: false,
        code: "PATH_TRAVERSAL",
        error: `Blocked path traversal outside /work: ${rawPath}`,
      };
    }
    normalized.push(seg);
  }

  if (normalized.length === 0) {
    return {
      ok: false,
      code: "DIRECTORY_TARGET",
      error: "Path must name a file inside /work.",
    };
  }

  const relPath = normalized.join("/");
  return {
    ok: true,
    relPath,
    guestPath: `${WORK_ROOT}/${relPath}`,
  };
}

/**
 * Apply a Pi-style surgical exact-match replacement and produce a unified diff preview.
 * @param {string} source
 * @param {string} oldText
 * @param {string} newText
 * @returns {{
 *   ok: true,
 *   content: string,
 *   lineStart: number,
 *   lineEnd: number,
 *   removedLines: number,
 *   addedLines: number,
 *   diff: string
 * } | {
 *   ok: false,
 *   code: string,
 *   error: string
 * }}
 */
export function applySurgicalEdit(source, oldText, newText) {
  if (typeof source !== "string") {
    return { ok: false, code: "INVALID_SOURCE", error: "Source file text must be a string." };
  }
  if (typeof oldText !== "string" || oldText.length === 0) {
    return { ok: false, code: "EMPTY_OLD_TEXT", error: "oldText must be a non-empty string." };
  }
  if (typeof newText !== "string") {
    return { ok: false, code: "INVALID_NEW_TEXT", error: "newText must be a string." };
  }

  const firstIndex = source.indexOf(oldText);
  if (firstIndex === -1) {
    return {
      ok: false,
      code: "MATCH_NOT_FOUND",
      error: "Exact oldText match not found in target file.",
    };
  }
  const secondIndex = source.indexOf(oldText, firstIndex + 1);
  if (secondIndex !== -1) {
    return {
      ok: false,
      code: "AMBIGUOUS_MATCH",
      error: "oldText matches multiple locations; provide more surrounding context.",
    };
  }

  const before = source.slice(0, firstIndex);
  const after = source.slice(firstIndex + oldText.length);
  const updated = `${before}${newText}${after}`;

  const lineStart = before.split("\n").length;
  const oldLines = oldText.split("\n");
  const newLines = newText.split("\n");
  const lineEnd = lineStart + oldLines.length - 1;

  const diffLines = [
    `@@ -${lineStart},${oldLines.length} +${lineStart},${newLines.length} @@`,
    ...oldLines.map((line) => `-${line}`),
    ...newLines.map((line) => `+${line}`),
  ];

  return {
    ok: true,
    content: updated,
    lineStart,
    lineEnd,
    removedLines: oldLines.length,
    addedLines: newLines.length,
    diff: diffLines.join("\n"),
  };
}

/**
 * Compute lowercase hex SHA-256 digest of a UTF-8 string or Uint8Array.
 * @param {string | Uint8Array} input
 * @returns {Promise<string>}
 */
export async function computeSha256Hex(input) {
  const bytes = typeof input === "string" ? TEXT_ENCODER.encode(input) : input;
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const digestBuffer = await globalThis.crypto.subtle.digest("SHA-256", copy);
  const digestBytes = new Uint8Array(digestBuffer);
  let hex = "";
  for (let i = 0; i < digestBytes.length; i += 1) {
    hex += digestBytes[i].toString(16).padStart(2, "0");
  }
  return hex;
}

/**
 * Compute deterministic SHA-256 over a map/record of workspace files.
 * @param {Record<string, string>} files
 * @returns {Promise<{ sha256: string, fileCount: number, totalBytes: number }>}
 */
export async function computeWorkspaceDigest(files) {
  const keys = Object.keys(files).sort();
  let totalBytes = 0;
  const chunks = [];
  for (const key of keys) {
    const content = String(files[key] ?? "");
    const byteLen = TEXT_ENCODER.encode(content).byteLength;
    totalBytes += byteLen;
    chunks.push(`FILE:${key}:${byteLen}\n${content}\n---END---\n`);
  }
  const sha256 = await computeSha256Hex(chunks.join(""));
  return {
    sha256,
    fileCount: keys.length,
    totalBytes,
  };
}

/**
 * Verify a digest-pinned extension source against its expected SHA-256 hex digest.
 * @param {{ name: string, source: string, expectedSha256: string, referenceSource?: string }} params
 * @returns {Promise<{
 *   ok: boolean,
 *   name: string,
 *   expectedSha256: string,
 *   actualSha256: string,
 *   byteLength: number,
 *   firstDiffOffset: number | null,
 *   diffDetail: string,
 *   verdict: string
 * }>}
 */
export async function verifyPinnedExtension({
  name,
  source,
  expectedSha256,
  referenceSource,
}) {
  const normalizedExpected = String(expectedSha256 || "").trim().toLowerCase();
  const actualSha256 = await computeSha256Hex(source);
  const byteLength = TEXT_ENCODER.encode(source).byteLength;
  const ok = normalizedExpected.length === 64 && actualSha256 === normalizedExpected;

  let firstDiffOffset = null;
  let diffDetail = "Exact SHA-256 match; extension approved for tool registration.";

  if (!ok) {
    if (typeof referenceSource === "string") {
      const refBytes = TEXT_ENCODER.encode(referenceSource);
      const srcBytes = TEXT_ENCODER.encode(source);
      const maxLen = Math.max(refBytes.length, srcBytes.length);
      for (let i = 0; i < maxLen; i += 1) {
        if (refBytes[i] !== srcBytes[i]) {
          firstDiffOffset = i;
          const expectedChar =
            i < refBytes.length ? String.fromCharCode(refBytes[i]) : "<EOF>";
          const actualChar =
            i < srcBytes.length ? String.fromCharCode(srcBytes[i]) : "<EOF>";
          diffDetail = `Tampered byte at offset ${i} (expected '${expectedChar}', got '${actualChar}'). Rejected before registration.`;
          break;
        }
      }
    } else {
      diffDetail = "SHA-256 digest mismatch. Rejected before registration.";
    }
  }

  return {
    ok,
    name,
    expectedSha256: normalizedExpected,
    actualSha256,
    byteLength,
    firstDiffOffset,
    diffDetail,
    verdict: ok ? "VERIFIED_REGISTERED" : "REJECTED_DIGEST_MISMATCH",
  };
}

const SECRET_KEY_PATTERN =
  /(key|token|secret|password|passwd|auth|bearer|credential|openai|anthropic|gemini|aws_|gcp_|github_token)/i;

/**
 * Inspect Linux `env` output for secret-like environment variable names.
 * @param {string} envOutput
 * @returns {{ totalVars: number, varNames: string[], matchedSecrets: string[], clean: boolean }}
 */
export function scanEnvForSecrets(envOutput) {
  const lines = String(envOutput || "")
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.includes("="));
  /** @type {string[]} */
  const varNames = [];
  /** @type {string[]} */
  const matchedSecrets = [];
  for (const line of lines) {
    const eqIdx = line.indexOf("=");
    const key = line.slice(0, eqIdx).trim();
    if (!key) continue;
    varNames.push(key);
    if (SECRET_KEY_PATTERN.test(key)) {
      matchedSecrets.push(key);
    }
  }
  return {
    totalVars: varNames.length,
    varNames,
    matchedSecrets,
    clean: matchedSecrets.length === 0,
  };
}

/**
 * @typedef {Object} SessionNode
 * @property {string} id
 * @property {string | null} parentId
 * @property {string} branch
 * @property {"root" | "user" | "tool_call" | "tool_result" | "assistant" | "checkpoint"} kind
 * @property {string} label
 * @property {string} summary
 * @property {Record<string, unknown>} payload
 * @property {string | null} workspaceSha256
 * @property {Record<string, string> | null} workspaceSnapshot
 * @property {string} createdAt
 */

/**
 * Tree-structured branching session modeled on pi's JSONL session tree.
 */
export class SessionTree {
  /**
   * @param {{ label?: string, workspaceSha256?: string | null, workspaceSnapshot?: Record<string, string> | null }} [opts]
   */
  constructor(opts = {}) {
    /** @type {Map<string, SessionNode>} */
    this.nodes = new Map();
    /** @type {string[]} */
    this.order = [];
    this.seq = 0;
    this.branchCounter = 1;
    this.activeBranch = "main";

    const root = this.append({
      parentId: null,
      branch: "main",
      kind: "root",
      label: opts.label || "session:root",
      summary: "Seeded /work workspace mounted via 9p MemoryFs (net: undefined)",
      payload: { task: "Fix bulk discount off-by-one bug in /work/calc.awk" },
      workspaceSha256: opts.workspaceSha256 ?? null,
      workspaceSnapshot: opts.workspaceSnapshot ? { ...opts.workspaceSnapshot } : null,
    });
    this.activeNodeId = root.id;
  }

  /**
   * Append a new node onto the active head (or specified parentId).
   * @param {{
   *   parentId?: string | null,
   *   branch?: string,
   *   kind: SessionNode["kind"],
   *   label: string,
   *   summary: string,
   *   payload?: Record<string, unknown>,
   *   workspaceSha256?: string | null,
   *   workspaceSnapshot?: Record<string, string> | null
   * }} entry
   * @returns {SessionNode}
   */
  append(entry) {
    const id = `n${++this.seq}`;
    const parentId =
      entry.parentId !== undefined ? entry.parentId : (this.activeNodeId ?? null);
    const branch = entry.branch || this.activeBranch;
    /** @type {SessionNode} */
    const node = {
      id,
      parentId,
      branch,
      kind: entry.kind,
      label: entry.label,
      summary: entry.summary,
      payload: entry.payload ? { ...entry.payload } : {},
      workspaceSha256: entry.workspaceSha256 ?? null,
      workspaceSnapshot: entry.workspaceSnapshot ? { ...entry.workspaceSnapshot } : null,
      createdAt: new Date().toISOString(),
    };
    this.nodes.set(id, node);
    this.order.push(id);
    this.activeNodeId = id;
    this.activeBranch = branch;
    return node;
  }

  /**
   * Rewind active head to an existing node and open a new branch name.
   * @param {string} nodeId
   * @param {string} [branchName]
   * @returns {{ ok: true, node: SessionNode, branch: string } | { ok: false, error: string }}
   */
  branchFrom(nodeId, branchName) {
    const target = this.nodes.get(nodeId);
    if (!target) {
      return { ok: false, error: `Unknown session node: ${nodeId}` };
    }
    const nextBranch =
      typeof branchName === "string" && branchName.trim()
        ? branchName.trim()
        : `branch-${++this.branchCounter}`;
    this.activeNodeId = target.id;
    this.activeBranch = nextBranch;
    return { ok: true, node: target, branch: nextBranch };
  }

  /**
   * Rewind active head to an existing node while preserving its branch.
   * @param {string} nodeId
   * @returns {{ ok: true, node: SessionNode } | { ok: false, error: string }}
   */
  rewindTo(nodeId) {
    const target = this.nodes.get(nodeId);
    if (!target) {
      return { ok: false, error: `Unknown session node: ${nodeId}` };
    }
    this.activeNodeId = target.id;
    this.activeBranch = target.branch;
    return { ok: true, node: target };
  }

  /**
   * Return the active lineage from root to activeNodeId.
   * @returns {SessionNode[]}
   */
  getActivePath() {
    /** @type {SessionNode[]} */
    const path = [];
    /** @type {string | null} */
    let cursor = this.activeNodeId;
    while (cursor) {
      const node = this.nodes.get(cursor);
      if (!node) break;
      path.push(node);
      cursor = node.parentId;
    }
    return path.reverse();
  }

  /**
   * Return direct children of a node.
   * @param {string} nodeId
   * @returns {SessionNode[]}
   */
  getChildren(nodeId) {
    /** @type {SessionNode[]} */
    const children = [];
    for (const id of this.order) {
      const node = this.nodes.get(id);
      if (node && node.parentId === nodeId) {
        children.push(node);
      }
    }
    return children;
  }

  /**
   * Return all nodes in insertion order.
   * @returns {SessionNode[]}
   */
  getAllNodes() {
    return this.order
      .map((id) => this.nodes.get(id))
      .filter((n) => Boolean(n));
  }

  /**
   * @param {string} nodeId
   * @returns {SessionNode | undefined}
   */
  getNode(nodeId) {
    return this.nodes.get(nodeId);
  }
}

/**
 * Deterministic Scripted Pi Loop planner (runs without any external API keys).
 * Inspects active path history and produces the next 4-tool action.
 * @param {SessionNode[]} activePath
 * @returns {{
 *   done: boolean,
 *   rationale: string,
 *   tool?: "read" | "write" | "edit" | "bash",
 *   args?: Record<string, unknown>,
 *   finalMessage?: string
 * }}
 */
export function getScriptedPiAction(activePath) {
  const toolResults = activePath.filter((node) => node.kind === "tool_result");
  const hasReadCalc = toolResults.some(
    (node) => node.payload.tool === "read" && String(node.payload.path || "").endsWith("calc.awk")
  );
  const testRuns = toolResults.filter(
    (node) =>
      node.payload.tool === "bash" &&
      String(node.payload.command || "").includes("run-tests.sh")
  );
  const hasEditCalc = toolResults.some(
    (node) =>
      node.payload.tool === "edit" &&
      String(node.payload.path || "").endsWith("calc.awk") &&
      node.payload.ok === true
  );
  const lastTest = testRuns[testRuns.length - 1];

  if (!hasReadCalc) {
    return {
      done: false,
      rationale: "Inspect /work/calc.awk with `read` before touching any code.",
      tool: "read",
      args: { path: "/work/calc.awk" },
    };
  }

  if (testRuns.length === 0) {
    return {
      done: false,
      rationale: "Run `/work/run-tests.sh` inside Linux 7.x `bash` to reproduce the failing test.",
      tool: "bash",
      args: { command: "sh /work/run-tests.sh" },
    };
  }

  if (!hasEditCalc && lastTest && lastTest.payload.exitCode !== 0) {
    return {
      done: false,
      rationale:
        "Apply a surgical `edit` to /work/calc.awk changing `qty > 5` to `qty >= 5` so SKU D-400 (qty=5) receives the 10% bulk discount.",
      tool: "edit",
      args: {
        path: "/work/calc.awk",
        oldText: '  if (tier == "bulk" && qty > 5) {',
        newText: '  if (tier == "bulk" && qty >= 5) {',
      },
    };
  }

  if (hasEditCalc && (!lastTest || lastTest.payload.exitCode !== 0 || testRuns.length < 2)) {
    return {
      done: false,
      rationale: "Re-run `sh /work/run-tests.sh` inside Linux 7.x `bash` to verify the fix.",
      tool: "bash",
      args: { command: "sh /work/run-tests.sh" },
    };
  }

  return {
    done: true,
    rationale: "All tests pass inside the isolated Linux 7.x guest.",
    finalMessage:
      "Fixed the bulk discount boundary bug in /work/calc.awk (`qty > 5` -> `qty >= 5`). `sh /work/run-tests.sh` now exits 0 with subtotal=46000, discount=2700, total=43300.",
  };
}

/**
 * Parse a live model completion (OpenAI native tool_calls or JSON text fallback)
 * into a validated Pi tool action or final response.
 * @param {{ content?: string, toolCalls?: Array<{ name?: string, argumentsRaw?: string }> }} completion
 * @returns {{
 *   done: boolean,
 *   tool?: "read" | "write" | "edit" | "bash",
 *   args?: Record<string, unknown>,
 *   finalMessage?: string,
 *   parseError?: string
 * }}
 */
export function parseModelAction(completion) {
  const allowedTools = new Set(["read", "write", "edit", "bash"]);
  if (Array.isArray(completion?.toolCalls) && completion.toolCalls.length > 0) {
    const first = completion.toolCalls[0];
    const name = String(first?.name || "").trim();
    if (!allowedTools.has(name)) {
      return {
        done: false,
        parseError: `Model requested disallowed tool "${name}". Allowed tools: read, write, edit, bash.`,
      };
    }
    try {
      const args =
        typeof first.argumentsRaw === "string" && first.argumentsRaw.trim()
          ? JSON.parse(first.argumentsRaw)
          : {};
      return {
        done: false,
        tool: /** @type {"read" | "write" | "edit" | "bash"} */ (name),
        args: args && typeof args === "object" ? args : {},
      };
    } catch {
      return {
        done: false,
        parseError: `Model returned invalid JSON arguments for tool "${name}".`,
      };
    }
  }

  const rawText = String(completion?.content || "").trim();
  const fencedMatch = rawText.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fencedMatch ? fencedMatch[1].trim() : rawText;

  if (candidate.startsWith("{") && candidate.endsWith("}")) {
    try {
      const parsed = JSON.parse(candidate);
      if (parsed && typeof parsed === "object") {
        if (typeof parsed.tool === "string" && allowedTools.has(parsed.tool)) {
          return {
            done: false,
            tool: /** @type {"read" | "write" | "edit" | "bash"} */ (parsed.tool),
            args:
              parsed.args && typeof parsed.args === "object" ? parsed.args : {},
          };
        }
        if (parsed.done === true && typeof parsed.summary === "string") {
          return { done: true, finalMessage: parsed.summary };
        }
      }
    } catch {
      // Fall through to plain text final response
    }
  }

  return {
    done: true,
    finalMessage: rawText || "Model returned an empty response.",
  };
}
