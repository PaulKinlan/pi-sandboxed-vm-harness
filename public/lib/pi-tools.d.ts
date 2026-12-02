export declare const WORK_ROOT: "/work";

export declare const SEEDED_PROJECT_FILES: Readonly<{
  "README.md": string;
  "data.csv": string;
  "calc.awk": string;
  "run-tests.sh": string;
}>;

export declare const PI_CORE_TOOLS: ReadonlyArray<{
  type: "function";
  function: {
    name: "read" | "write" | "edit" | "bash";
    description: string;
    parameters: Record<string, unknown>;
  };
}>;

export declare const VERIFIED_EXTENSION_SOURCE: string;
export declare const TAMPERED_EXTENSION_SOURCE: string;
export declare const PINNED_EXTENSION_SHA256: string;

export interface CompatibilityRow {
  capability: string;
  browserVm: string;
  nativePiCli: string;
  requirement: string;
  status: "ready" | "needs-distro";
}

export declare const COMPATIBILITY_MATRIX: ReadonlyArray<CompatibilityRow>;

export declare function resolveWorkPath(
  rawPath: string
):
  | { ok: true; guestPath: string; relPath: string }
  | { ok: false; error: string; code: string };

export declare function applySurgicalEdit(
  source: string,
  oldText: string,
  newText: string
):
  | {
      ok: true;
      content: string;
      lineStart: number;
      lineEnd: number;
      removedLines: number;
      addedLines: number;
      diff: string;
    }
  | { ok: false; code: string; error: string };

export declare function computeSha256Hex(
  input: string | Uint8Array
): Promise<string>;

export declare function computeWorkspaceDigest(
  files: Record<string, string>
): Promise<{ sha256: string; fileCount: number; totalBytes: number }>;

export declare function verifyPinnedExtension(params: {
  name: string;
  source: string;
  expectedSha256: string;
  referenceSource?: string;
}): Promise<{
  ok: boolean;
  name: string;
  expectedSha256: string;
  actualSha256: string;
  byteLength: number;
  firstDiffOffset: number | null;
  diffDetail: string;
  verdict: string;
}>;

export declare function scanEnvForSecrets(envOutput: string): {
  totalVars: number;
  varNames: string[];
  matchedSecrets: string[];
  clean: boolean;
};

export interface SessionNode {
  id: string;
  parentId: string | null;
  branch: string;
  kind: "root" | "user" | "tool_call" | "tool_result" | "assistant" | "checkpoint";
  label: string;
  summary: string;
  payload: Record<string, unknown>;
  workspaceSha256: string | null;
  workspaceSnapshot: Record<string, string> | null;
  createdAt: string;
}

export declare class SessionTree {
  nodes: Map<string, SessionNode>;
  order: string[];
  seq: number;
  branchCounter: number;
  activeBranch: string;
  activeNodeId: string;
  constructor(opts?: {
    label?: string;
    workspaceSha256?: string | null;
    workspaceSnapshot?: Record<string, string> | null;
  });
  append(entry: {
    parentId?: string | null;
    branch?: string;
    kind: SessionNode["kind"];
    label: string;
    summary: string;
    payload?: Record<string, unknown>;
    workspaceSha256?: string | null;
    workspaceSnapshot?: Record<string, string> | null;
  }): SessionNode;
  branchFrom(
    nodeId: string,
    branchName?: string
  ): { ok: true; node: SessionNode; branch: string } | { ok: false; error: string };
  rewindTo(
    nodeId: string
  ): { ok: true; node: SessionNode } | { ok: false; error: string };
  getActivePath(): SessionNode[];
  getChildren(nodeId: string): SessionNode[];
  getAllNodes(): SessionNode[];
  getNode(nodeId: string): SessionNode | undefined;
}

export declare function getScriptedPiAction(activePath: SessionNode[]): {
  done: boolean;
  rationale: string;
  tool?: "read" | "write" | "edit" | "bash";
  args?: Record<string, unknown>;
  finalMessage?: string;
};

export declare function parseModelAction(completion: {
  content?: string;
  toolCalls?: Array<{ name?: string; argumentsRaw?: string }>;
}): {
  done: boolean;
  tool?: "read" | "write" | "edit" | "bash";
  args?: Record<string, unknown>;
  finalMessage?: string;
  parseError?: string;
};
