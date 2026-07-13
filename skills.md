# Project Skills

This project keeps project-local Codex skills under `.codex/skills/`.

## CodeGraph

Source: `colbymchenry/codegraph`

Installed skills:

- `.codex/skills/add-lang/`
  - Use when working inside the CodeGraph repository to add or validate support for a new tree-sitter language.
  - Trigger examples: `/add-lang lua`, "add support for Zig in codegraph".
- `.codex/skills/agent-eval/`
  - Use when benchmarking CodeGraph retrieval quality against a real repository.
  - Trigger examples: `/agent-eval`, "benchmark codegraph on a TypeScript repo".

## Usage Notes

- These skills are project-local reference copies. Restart Codex after adding or changing skills if you want the runtime to discover them.
- Do not run CodeGraph benchmarks unless the user explicitly asks; they can launch paid `claude -p` runs and mutate the active CodeGraph install during the audit workflow.
- For this application repository, use CodeGraph only when a `.codegraph/` directory exists at the repository root. If no index exists, use normal code search tools.
