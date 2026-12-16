# CalcTree

CalcTree is a browser-based mathematical expression tree explorer built with React, TypeScript, and Vite. It tokenizes and parses arithmetic expressions, visualizes the AST and traversals, formats Prefix/Infix/Postfix notation, evaluates expressions, plots one-variable functions, differentiates and simplifies ASTs, and keeps variable assignments and calculation history in local storage.

## Requirements

- Node.js 20.19+ or 22.12+ (the Vite toolchain requires a modern Node runtime).
- npm.
- Optional: Lean 4 to recompile the formalization under `lean/`.

## Install and run

```sh
npm install
npm run dev
```

Open the local Vite URL printed by the command. Build and preview with:

```sh
npm run build
npm run preview
```

## Verify

```sh
node --test tests/core.test.cjs
npm exec -- tsc --noEmit -p tsconfig.app.json
npm run lint
npm run build
npm run benchmark
npm run test:e2e
```

The deterministic 500-expression fixture can be regenerated with:

```sh
node tests/generate-500-expressions.cjs
```

The test compares results with MathJS and precomputed closed-form values at relative error below `1e-12`. Parser-equivalence tests use deterministic generated expressions; derivative finite-difference testing uses seed `0xdecafbad` and 200 valid points. The E2E test is skipped when Playwright's Chromium executable is not already installed; this repository does not download browser runtimes. See [architecture and mathematical notes](docs/architecture-and-mathematics.md) for exact methods, complexity, informal proofs, domain assumptions, benchmark measurements, and Lean status.

## Expression syntax

Binary operators are `+`, `-`, `*`, `/`, and `^`; exponentiation is right-associative. Unary `+` and `-`, parentheses, identifiers, and the single-argument functions `sin`, `cos`, `tan`, `sqrt`, `ln`, `log`, `exp`, and `abs` are supported. Trigonometric functions use radians; `ln` is natural log and `log` is base 10. Built-in `pi` and `e` can be overridden by numeric assignments.

Variables are entered one per line, for example `x = 2`. The graph panel uses `x` as its independent variable. Its sampled points that fail evaluation are left as gaps.

## Current limitations

- The Lean theorem covers the literal/addition fragment of postfix stack evaluation, not every production operator/function. It was compiled with Lean 4.37.0 and `#print axioms` reported no axioms for `postfix_correct`.
- The browser workflow test is present but skipped when Chromium is unavailable. The current environment has no Playwright Chromium binary.
- The 500-case mathjs comparison exercises five deterministic expression families; it is not exhaustive over all grammar combinations.
- Derivative formulas for general powers require a positive base; the `abs` derivative is valid only where its argument is nonzero. The deterministic 200-point finite-difference experiment is numerical evidence, not proof.
- Simplification performs a single bottom-up pass. It does not factor or cancel algebraically, and some rewrites can extend the domain (notably zero multiplication over an undefined subexpression).
- This repository has no Lake configuration. With Lean 4 installed, compile from the project root using `lean lean/CalcTreeProof.lean`.

## Contributor notes

See [AGENTS.md](AGENTS.md) for project layout, coding conventions, and verification commands.
