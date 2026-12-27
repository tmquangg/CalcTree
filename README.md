# CalcTree

CalcTree is an interactive expression-tree explorer for arithmetic expressions. It includes two parsers, Prefix/Infix/Postfix notation, tree traversals, numerical evaluation, plotting, symbolic differentiation, simplification, and persistent variable/history panels.

## Requirements and setup

- Node.js 24 LTS (Node 22.12+ is supported by the Vite toolchain).
- npm.
- Lean 4.37.0 only when compiling the formal proof locally; CI provisions it from `lean-toolchain`.

```sh
cd CalcTree-1.0
npm ci
npm run dev
```

## Verification

```sh
npm test
npm run test:coverage
npm run test:property
npm run test:mutation
npm run lint
npm run build
npm run benchmark
npm run benchmark:profile
lean lean/CalcTreeProof.lean
```

The core suite uses Node's built-in `node:test`. Coverage uses c8 over source-mapped TypeScript transpilation and enforces 85% overall core branch coverage. Property tests use fixed fast-check seeds and print run counts. Mutation testing targets `src/core/expression/evaluation.ts`; surviving mutants remain visible in the Stryker report. Benchmark profiling writes a local CPU profile under ignored `reports/benchmark/`.

The deterministic MathJS reference dataset has 600 unique expressions and seed `0x6ca1c0de`. Regenerate it with `node tests/generate-600-expressions.cjs`. The finite-difference experiment uses 200 samples and seed `0xdecafbad`.

## Expression syntax

Binary operators are `+`, `-`, `*`, `/`, and `^`; exponentiation associates right. Unary `+` and `-`, parentheses, identifiers, and single-argument `sin`, `cos`, `tan`, `sqrt`, `ln`, `log`, `exp`, and `abs` are supported. Trigonometric functions use radians; `ln` is natural log and `log` is base 10. `pi` and `e` are built-in constants that assignments may override.

## Project structure

- `src/core/lexer` — positioned lexical analysis.
- `src/core/parser` — Shunting-yard and Recursive Descent parsers.
- `src/core/expression` — AST algorithms and persistence helpers.
- `src/components`, `src/App.tsx` — React interface.
- `tests/core.test.cjs` — Node tests and generated property cases.
- `benchmarks/core.bench.cjs` — reproducible microbenchmarks.
- `lean/CalcTreeProof.lean` — Lean postfix-evaluation model.
- `.github/workflows/ci.yml` — tests, coverage, static checks, build, and Lean compilation.

## Known limitations

- The Lean theorem proves a natural-number literal/addition postfix model, not the complete TypeScript implementation.
- Playwright E2E is not part of CI. The local workflow skips when Chromium is absent; no browser runtime is downloaded.
- Simplification conservatively keeps symbolic `0*x` and `1^x` to preserve errors from unresolved or invalid subexpressions.
- Differentiation has domain restrictions for general powers and `abs`; graphing uses finite uniform samples and can miss narrow features between sample points.
- Benchmark results are local microbenchmark observations. They do not establish application-level speedups or cross-machine performance.

## Pull request workflow

Create a feature branch, make and test changes, open a pull request, and ask another team member to review it before merging into `main`. This describes the intended process; it does not claim that a second-person review occurred.
