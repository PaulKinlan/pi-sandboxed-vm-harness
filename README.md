# Pi Sandboxed VM Harness

Minimalist [`pi`](https://pi.dev/)-style coding agent harness executing its 4 core tools (`read`, `write`, `edit`, `bash`), tree-structured branching sessions, and SHA-256 digest-pinned extensions inside an isolated, offline [Unkernel](https://unkernel.dev/) Linux 7.x Dedicated Worker (`112 MiB` RAM, `net: undefined`, 9p `MemoryFs` mounted at `/work`).

- **Live demo:** https://pi-sandboxed-vm-harness.kinlan-test.workers.dev
- **Zero API keys in guest VM:** Model inference (Deterministic Scripted Pi Loop, Port Authority AI Router over `https://llmchannel.dev/router.js`, Chrome Built-in `LanguageModel`, or local Ollama on `http://localhost:11434`) stays in the host browser tab.

## Local Verification

```bash
npm run check
```

This copies `unkernel@0.3.0-261202-b033dc7` assets into `public/vendor/unkernel/0.3.0-261202-b033dc7/`, runs `tsc --noEmit`, executes unit + real Linux 7.x `unkernel` + Worker CSP/HTML/CSS hygiene tests, and validates `wrangler deploy --dry-run`.
