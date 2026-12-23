# CalcTree contributor guide

## Architecture

- `src/core/lexer`: positioned tokenization and syntax errors.
- `src/core/parser`: shunting-yard and recursive-descent parsers, plus postfix-to-AST construction.
- `src/core/expression`: typed AST and pure traversal, notation, recursive and postfix evaluation, graph sampling, differentiation, simplification, and persistence logic.
- `src/components` and `src/App.tsx`: React presentation and interaction only.
- `tests/core.test.cjs`: Node built-in tests. It transpiles TypeScript core modules into an OS temporary directory and removes the output after normal execution. Coverage mode emits inline source-mapped files into a temporary project directory; `tests/run-coverage.cjs` removes them after c8 finishes. MathJS is used as an independent numerical reference and fast-check supplies reproducible properties.
- `stryker.config.mjs`: StrykerJS targets the recursive evaluator with the TAP adapter for Node's built-in test runner.
- `tests/generate-600-expressions.cjs` regenerates the deterministic 600-expression fixture using seed `0x6ca1c0de`.
- `benchmarks/core.bench.cjs` reports median and IQR after two warmups and seven samples; the profile script uses Node's CPU profiler.
- `.github/workflows/ci.yml` runs tests, coverage, TypeScript, ESLint, build, and Lean compilation on pushes and pull requests to `main`.
- `e2e/workflow.spec.cjs` contains the Playwright workflow test and skips if Chromium is not already present.

## Conventions

- Keep mathematical operations pure and independent of React and browser APIs.
- Extend the discriminated AST and use explicit operator/function unions.
- Report syntax errors with source positions and evaluation errors with typed codes.
- Do not use `eval`, `Function`, `any`, or lint suppressions.
- Add regression tests to the Node harness and preserve temporary-directory cleanup.
- Document mathematical domain assumptions and distinguish informal reasoning from machine-checked proofs.

## Verification commands

- `node --test tests/core.test.cjs`
- `npm test`
- `npm run test:coverage` (c8 source-mapped TypeScript; enforces at least 85% aggregate core branch coverage)
- `npm run test:property` (the fast-check properties are also part of the core suite)
- `npm run test:mutation` (StrykerJS on `evaluation.ts`; Windows may require a process able to create directory symlinks)
- `npm run test:e2e` (skips if a local Playwright Chromium runtime is unavailable; do not download a runtime without authorization)
- `npm exec -- tsc --noEmit -p tsconfig.app.json`
- `npm run lint`
- `npm run build`
- Regenerate the deterministic numerical fixture with `node tests/generate-600-expressions.cjs`.
- Run median/IQR-of-seven benchmarks after two warmups with `npm run benchmark`; use `npm run benchmark:profile` for Node CPU profiling. Generated profiles are local and ignored.

The Lean source under `lean/` compiles directly with Lean 4 using `lean lean/CalcTreeProof.lean`. This repository has no Lake configuration. `postfix_correct` is machine-checked for the literal/addition formal fragment; recheck its axiom report with the `#print axioms` command at the end of the source.
