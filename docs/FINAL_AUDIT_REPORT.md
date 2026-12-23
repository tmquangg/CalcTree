# CalcTree Final Audit Report (Phases 1–9)

**Audit date:** 2026-12-16  
**Scope:** Audit of the Phase 1–9 implementation, fresh verification, documentation accuracy, and the authorized two-issue correctness-fix pass. The fix pass changes only simplification behavior for unsafe symbolic rewrites and guarded storage initialization. No software was installed and no Chromium download was attempted.

**Historical snapshot note:** Sections 1–8 and their verification table record the 2026-12-16 audit state. Their 27-test and 500-case counts are historical. See “Final completion verification” at the end for current results after the dataset expansion and graph-range fix.

## 1. Executive summary

The project builds cleanly and its current automated core suite passes: 27 tests, including regression coverage for undefined simplification operands and storage getter failures, AST shape checks, parser equivalence over 400 seeded expressions and listed edge cases, MathJS comparisons over 500 fixed expressions, postfix evaluator comparisons, and 200 seeded finite-difference points. TypeScript, ESLint, and production build checks also pass. Lean 4.37.0 compiles the `postfix_correct` proof and reports that it depends on no axioms.

The final correctness-fix pass removed the unsafe symbolic rewrites `0*x -> 0` and `1^x -> 1`; numeric cases still simplify by constant folding. Undefined-variable evaluation errors are preserved for both multiplication operand orders and unit-base powers. Storage-property access now falls back to a stable in-memory store if the browser getter throws. Browser UI behavior remains unverified: the Playwright workflow was skipped because Chromium is unavailable, as requested.

**Readiness:** The project is in good shape for a university demonstration and oral defense with the scope limitations below disclosed. It is not a fully machine-verified implementation: the Lean theorem proves a natural-number/literal-and-addition model, not the full TypeScript evaluator or parser.

## 2. Verified completed features

- **Typed expression model and lexer:** `src/core/expression/ast.ts` defines a discriminated AST with explicit unary, binary, and function-name unions. `src/core/lexer/lexer.ts` emits source positions and positioned syntax errors.
- **Two parsers:** `src/core/parser/shuntingYard.ts` implements shunting-yard conversion and postfix tree construction; `src/core/parser/recursiveDescent.ts` implements a second parser over the shared token and AST types. The grammar and precedence behavior are documented in `docs/architecture-and-mathematics.md`.
- **AST algorithms:** `src/core/expression/notation.ts`, `traversal.ts`, `evaluation.ts`, `postfixEvaluation.ts`, `differentiation.ts`, `simplification.ts`, and `graphing.ts` implement the reported notation, traversal, recursive and stack evaluation, differentiation, simplification, and graph sampling features.
- **Persistence and UI integration:** `src/core/expression/persistence.ts` parses assignments and handles history/storage data. `src/App.tsx` connects evaluation, notation, calculus, graphing, and history; components render the tree and traversal controls.
- **Responsive styling:** `src/App.css`, `src/index.css`, and component styles include a narrow-screen layout and flexible graph SVG viewport. This is source inspection only; actual browser rendering was not exercised.
- **Automated tests:** `tests/core.test.cjs` uses `node:test` and strict assertions. The suite exercises core operations and an integration-style workflow without launching React in a browser.

## 3. Findings by severity

### Critical

None found in the inspected implementation or fresh command results.

### High

None found in the inspected implementation or fresh command results.

### Medium

1. **Simplification could erase undefined subexpressions (resolved).**
   - **Location:** `src/core/expression/simplification.ts`, `rewrite`, power (`^`) rules.
   - **Original evidence:** The previous rules reduced `0*x`, `x*0`, and `1^x` without knowing whether `x` was assigned or whether the operand expression was valid.
   - **Impact:** Those rules could turn an `UNDEFINED_VARIABLE` evaluation error into a numeric result.
   - **Resolution:** Symbolic zero products and symbolic unit-base powers are now retained. Numeric expressions still fold; tests confirm both numeric cases and preservation of undefined-variable errors.

2. **The formal proof covers a meaningful but narrow fragment.**
   - **Location:** `lean/CalcTreeProof.lean`, `CalcExpr`, `PostfixRuns`, `postfix_correct`.
   - **Evidence:** `CalcExpr` contains only natural-number literals and addition; `PostfixToken` contains push and add. `postfix_correct` proves the encoded token sequence transforms any initial stack to `calcEval expression :: stack` under `PostfixRuns`.
   - **Impact:** This is a real structural-induction proof of the postfix stack invariant for that fragment, but it does not machine-check the production TypeScript implementation, floating-point arithmetic, other operators/functions, parsing, or error handling.
   - **Recommended action:** Present it as a verified model/fragment, not a proof of the entire CalcTree implementation. The existing architecture documentation correctly states this scope.

### Low

1. **History/assignment initialization assumed storage access itself succeeds (resolved).**
   - **Location:** `src/App.tsx`, `useState` initializers calling `loadAssignments(window.localStorage)` and `loadHistory(window.localStorage)`.
   - **Original evidence:** Storage helper functions caught errors from `getItem`/`setItem`, but JavaScript evaluated `window.localStorage` before entering those helpers.
   - **Impact:** This could cause an environment-specific startup failure where browser storage is blocked. It was not reproducible in the current non-browser audit environment.
   - **Resolution:** `src/App.tsx` obtains browser storage through `storageOrFallback`; if the property getter throws, a stable in-memory `KeyValueStorage` is used. A focused test verifies getter failure and fallback persistence.

2. **Browser-driven workflow remains unverified by design.**
   - **Location:** `e2e/workflow.spec.cjs`, `playwright.config.cjs`.
   - **Evidence:** `npm run test:e2e` exited 0 and reported `1 skipped`; the test's skip condition checks whether Playwright's Chromium executable exists. No browser was downloaded or installed.
   - **Impact:** No evidence from this audit establishes browser rendering, responsive behavior, event wiring, or end-to-end history restoration in an actual browser. Core workflow behavior is tested at module level.
   - **Recommended action:** Keep the limitation visible. Run the existing Playwright workflow only in an environment where Chromium is already provisioned and authorized.

3. **Trigonometric singularities are limited by floating-point representation.**
   - **Location:** `src/core/expression/evaluation.ts`, `evaluateFunction` (`tan`).
   - **Evidence:** `Math.tan` can return a very large but finite number for a floating-point approximation of a mathematical pole; the evaluator rejects non-finite results but does not detect every exact mathematical singularity.
   - **Impact:** A sampled value near a tangent pole may appear as a large finite result rather than a domain error. This is a numeric representation limitation, not a general evaluator failure.
   - **Recommended action:** Document the floating-point limitation when discussing tangent domains; avoid claiming exact singularity detection.

## 4. Mathematical correctness findings

- **Arithmetic and precedence:** Existing parser tests assert AST structure for `-2^2`, `(-2)^2`, `2^3^2`, `2^-3`, nested unary operations, and grouped expressions. The grammar gives exponentiation right associativity and allows negative exponents. Both parsers are compared structurally.
- **Evaluation:** `evaluate` recursively handles every AST variant and supported operator/function. It raises typed `EvaluationError`s for undefined variables, division by zero, invalid real domains, and non-finite results. Constants `pi` and `e` are defaults and own-property assignments override them. Trigonometric functions use JavaScript's radian functions; `ln` uses `Math.log`; `log` uses `Math.log10`.
- **Postfix evaluation:** `evaluatePostfix` independently executes token operations on a numeric stack, checks operand counts and final stack cardinality, and shares the typed error categories. Tests compare representative expressions with recursive evaluation. Function/operator cases are maintained separately, which is suitable for algorithm independence but creates a future drift risk.
- **Differentiation:** The AST rules cover unary, arithmetic, supported functions, and repeated orders. General variable exponent differentiation uses `u^v(v' ln u + v u'/u)` and thus requires `u > 0`; integer constant-power rules have ordinary real-domain caveats. `abs` differentiation is valid only away from zero. These restrictions are documented; derivative ASTs do not encode them.
- **Simplification:** Finite numeric folding avoids folding `0^0`, division by zero, or non-finite results. Symbolic `0*x`, `x*0`, and `1^x` are retained so potentially undefined operands remain evaluated. The trade-off is that some derivative trees remain less compact, for example `2*x + (0*x + 3)` rather than `2*x + 3`, preserving error behavior when `x` is unassigned.
- **Graph sampling:** Invalid and non-finite samples become gaps. Samples are uniform across the validated x interval. Automatic y limits use finite samples and add padding when both limits are automatic. It is a sampling plot, so narrow features/poles between sample points may be missed.
- **Persistence:** Assignment parsing rejects duplicate names and non-finite values. History load rejects malformed JSON and filters basic record fields. `createdAt` is only checked as a number, not finite; the UI does not depend on it for evaluation. Storage method failures are swallowed by the helpers; property getter failures now select the in-memory fallback.

## 5. Lean formal verification

- **Toolchain:** Lean 4.37.0, x86_64-windows-gnu, commit `8ace68f13a4e75a6379035dc8cb6366221ca8c1d`; Lake 5.0.0 is present. Direct compilation emitted an offline latest-release lookup warning, then used the installed toolchain.
- **Theorem names:** `postfixRuns_append` and `postfix_correct`.
- **Statement:** For any `CalcExpr` and initial natural-number stack, `PostfixRuns (encodePostfix expression) stack (calcEval expression :: stack)`.
- **Proof structure:** `postfix_correct` is by induction on the expression. The addition case composes derivations for left and right encodings using `postfixRuns_append`, then applies the binary-add transition.
- **Axioms/placeholders:** Lean printed `'postfix_correct' does not depend on any axioms`. A source scan found no `sorry`, `admit`, or custom `axiom` declaration.
- **Lake:** No `lakefile.lean` or `lakefile.toml` exists at the repository root or under `lean/`, so there is no project Lake target to invoke. Direct compilation is reproducible.
- **Relationship to production:** The transition relation mirrors stack pushes and binary addition and its theorem is relevant to the production postfix evaluator's central stack invariant. It is a formal model, not a refinement proof tying Lean definitions to TypeScript source.

## 6. Testing results and exact commands

Commands ran from the repository root. Windows PowerShell commands used `npm.cmd` where needed.

| Check | Exact command | Result |
|---|---|---|
| Core tests and numerical validation | `node --test tests/core.test.cjs` | Exit 0; 27 tests, 27 passed, 0 failed, 0 skipped. Includes new undefined-operand and storage-getter regressions, 500 MathJS reference cases, 400 deterministic parser-equivalence expressions plus edge cases, and 200 finite-difference samples. |
| TypeScript | `npm.cmd exec -- tsc --noEmit -p tsconfig.app.json` | Exit 0; no diagnostics. |
| ESLint | `npm.cmd run lint` | Exit 0; `eslint .` emitted no findings. |
| Production build | `npm.cmd run build` | Exit 0; `tsc -b` passed and Vite 8.4.4 built 32 modules. Output: JS 242.35 kB (75.51 kB gzip), CSS 6.40 kB (2.13 kB gzip). |
| Browser E2E runner | `npm.cmd run test:e2e` | Exit 0; 1 workflow skipped, 0 run. Chromium is unavailable. This is not an E2E pass. |
| Benchmark | `npm.cmd run benchmark` | Exit 0; Node v24.24.0, 2 warmups, 7 runs, median; measurements below. |
| Lean toolchain and theorem | `lean --version` then `lean lean/CalcTreeProof.lean` | Both exit 0. Version 4.37.0; output includes `'postfix_correct' does not depend on any axioms`. A warning says latest release could not be queried and the installed version was used. |
| Placeholder scan | `rg -n -i '\bsorry\b|\badmit\b|^\s*axiom\s' lean` | No matches. `rg` returns 1 for no matches; this is expected. |

### Numerical methodology

- At the time of this audit, the numerical fixture contained 500 cases and used five expression families plus closed-form references. It has since been expanded; the current fixture is `tests/fixtures/expressions-600.json`, generated by `tests/generate-600-expressions.cjs`, and uses 600 unique source strings compared against MathJS.
- Finite-difference checks use LCG seed `0xdecafbad`, 200 points over five expression families, central step `1e-5`, a symbolic-vs-analytic relative-scaled tolerance `1e-10`, and finite-difference-vs-analytic relative-scaled tolerance `2e-5`. Sampling intervals keep logarithm and square-root inputs positive and avoid the quotient pole. These are empirical checks, not universal proof.
- At the 2026-12-16 snapshot, parser equivalence used seed `0x51c0ffee`, 400 generated expressions, and 14 explicit valid examples. The current test adds a fifteenth explicit valid expression; see the final completion update below.

## 7. Complexity and benchmark analysis

The code and documentation's asymptotic analysis is broadly consistent with implementation shape:

| Algorithm | Expected time | Space / qualification |
|---|---:|---|
| Lexer | O(L) | O(n) emitted tokens; L source length. |
| Shunting-yard plus postfix tree build | O(n) | O(n) token/operator/AST stacks. |
| Recursive descent | O(n) | O(h) call stack plus O(n) AST; deeply nested inputs can hit JS recursion limits. |
| Recursive AST evaluation | O(n) | O(h) call stack. |
| Postfix stack evaluation | O(n) | O(d) numeric stack, where d is peak stack depth. |
| Tree traversals and notation | O(n) | O(n) output; O(h) recursion, excluding returned output. |
| Differentiation | O(total intermediate AST sizes) | Output can grow rapidly, particularly for repeated/general-power rules. It is not accurately summarized as always O(n). |
| Simplification | O(n) | One recursive postorder pass; O(h) recursion and output construction. |
| Graph sampling | O(mn) | m samples and n-node evaluator, plus O(m) points. |

The postfix depth statement uses binary-tree height measured in edges with leaves at height 0: peak stack depth is at most height + 1, and a right-comb tree attains the bound. The test checks representative shapes and an attaining right comb; the derivation in `docs/architecture-and-mathematics.md` is informal, not Lean-verified.

### Fresh benchmark output

Exact command: `npm.cmd run benchmark`. Runtime Node v24.24.0; two warmups; seven measured runs per operation; median; all times in milliseconds. Inputs are sums of parenthesized `(x + c)` terms.

| Terms | Input chars | Shunting parse | Recursive descent | Evaluation | Differentiation | Simplification |
|---:|---:|---:|---:|---:|---:|---:|
| 10 | 98 | 0.0469 | 0.0338 | 0.0094 | 0.0053 | 0.0078 |
| 50 | 538 | 0.2924 | 0.1187 | 0.0265 | 0.0147 | 0.0259 |
| 100 | 1089 | 0.1765 | 0.1992 | 0.0375 | 0.0341 | 0.0176 |
| 200 | 2289 | 0.3504 | 0.2815 | 0.0537 | 0.0125 | 0.0203 |

These are small, noisy, single-machine observations and do not establish linear scaling or mobile-browser performance. Differentiation timings are non-monotonic, which reinforces that this microbenchmark is exploratory. The benchmark covers both parser paths, evaluation, differentiation, and simplification; it does not directly time graph sampling or postfix evaluation.

## 8. UI and integration findings

- **Verified by source and module tests:** The React application exposes expression input and positioned parse errors, assignments and evaluation feedback, all three notation forms, an expression tree, traversal controls, derivative and simplified output, graph range controls, and history restoration/clearing.
- **Traversal:** `TraversalAnimator` reuses `traversalNodes`; its expression component is keyed by expression text in `App.tsx`, and mode changes reset step/play state. Component behavior has not been driven in an actual browser in this audit.
- **Graph:** SVG path segments split at null/out-of-range points. Axes and graph ranges derive from sampled data. The sampling behavior is unit-tested; SVG layout is not browser-verified.
- **Responsive behavior:** CSS switches the two-column workspace to one column at 720px and the graph uses a fixed viewBox intended to scale responsively. No screenshots or viewport-driven E2E checks were performed.
- **History:** Successful results are added asynchronously and capped at 50; selecting a record restores its expression and assignments. Storage serialization is unit-tested; the React event workflow was skipped with browser E2E.

## 9. Documentation inconsistencies

1. `docs/architecture-and-mathematics.md` said parser equivalence covered “400 generated expressions and 15 specified edge examples,” while the `examples` array in `tests/core.test.cjs` contains 14 explicit valid examples. The assertions cover every listed example. **Corrected during this audit:** the documentation now says 14.
2. The benchmark table already in `docs/architecture-and-mathematics.md` records an earlier representative run and differs from this audit's fresh run. It is labeled as representative and its warning about noise is appropriate; use the fresh table in this report as the dated audit evidence rather than treating either run as a performance guarantee.
3. `docs/differentiation-and-simplification.md` previously documented domain extension from `0*x -> 0` but omitted `1^x -> 1` erasing an undefined exponent. **Corrected during the audit and fix pass:** it now describes the conservative rewrites and explicitly states that symbolic zero products/unit-base powers remain intact.
4. The user guide and README describe the major UI/core features consistently with source inspection. Their browser usability claims remain source-level descriptions because browser execution was skipped.

## 10. Remaining limitations

- Chromium browser E2E and actual desktop/mobile rendering were not run; no browser/runtime was installed.
- Lean formalization proves only the natural-number literal/addition fragment of postfix stack semantics, with a no-axioms result; the production algorithms remain justified by tests and informal arguments.
- Simplification no longer applies symbolic `0*x` or `1^x` rewrites that erase potentially undefined operands; numeric cases still fold.
- General-power and absolute-value derivatives are domain-qualified; repeated differentiation can rapidly expand ASTs.
- Floating-point arithmetic can lose precision or approximate mathematical singularities; finite-result checks cannot recover exact real-number behavior.
- Graphing is finite uniform sampling and may miss narrow features or singularities between samples.
- No Lake project configuration exists, so direct Lean compilation is the applicable verification path.
- No universal benchmark conclusion is supported by the small microbenchmark.

## 11. Final readiness assessment

**Ready for academic presentation with caveats.** The implementation has working core functionality and meaningful repeatable tests, and all executable quality checks that do not require Chromium passed. For submission, clearly distinguish tests from proofs, identify the narrow scope of the Lean theorem, state the domain assumptions on differentiation, and explain the conservative simplifier trade-off. Do not describe the UI as browser-E2E verified.

### Oral-defense questions to prepare for

- How does the shunting-yard operator stack resolve equal precedence differently for left- and right-associative operators?
- Why does the grammar place `power` under `unary` while allowing a unary expression on the exponent's right side?
- What invariant does the postfix evaluator maintain, and why must a binary operator pop right before left?
- How do the recursive-descent and shunting-yard parsers encode the same precedence rules, and what does the seeded differential test establish?
- Why is the postfix maximum stack depth bounded by tree height plus one, and why does a right comb attain the bound?
- Which induction hypotheses are used in the recursive evaluator and differentiation correctness arguments?
- What termination measure applies to simplification, and why does termination not alone prove semantic preservation?
- On what domains are the general `u^v` and `abs(u)` derivative rules valid?
- What does `postfix_correct` prove, what does `postfixRuns_append` contribute, and which production behaviors are outside the Lean model?
- Why are the MathJS comparison and finite-difference experiment evidence rather than proofs?

## 12. Final correctness-fix pass

**Files changed:**

- `src/core/expression/simplification.ts` — retain symbolic zero products and symbolic unit-base powers; numeric cases still simplify through finite constant folding.
- `src/core/expression/persistence.ts` — add a small in-memory `KeyValueStorage` and a guarded storage getter helper.
- `src/App.tsx` — route local-storage access through the guarded helper and reuse one fallback store for the component lifetime.
- `tests/core.test.cjs` — add regression cases for both zero-product operand orders, `1^missing`, numeric simplification, and storage getter failure; update expected conservative derivative notation.
- `docs/architecture-and-mathematics.md` and `docs/differentiation-and-simplification.md` — update simplification example and behavior documentation.
- `docs/FINAL_AUDIT_REPORT.md` — record the fix status and current verification results.

**Trade-off:** Symbolic derivative output may remain less compact. For `x^2 + 3*x`, simplification now yields `2*x + (0*x + 3)` rather than `2*x + 3`, so evaluation still observes an unassigned `x` in the retained subtree. The parser, evaluator, differentiation rules, and Lean theorem were not changed.

**Post-fix verification:** `node --test tests/core.test.cjs` exited 0 (27/27 passed); TypeScript check exited 0; ESLint exited 0; production build exited 0 (Vite 8.4.4; JS 242.35 kB, CSS 6.40 kB); Lean 4.37.0 compilation exited 0 and printed `'postfix_correct' does not depend on any axioms`. Exact commands and outputs are listed in Section 6. Browser E2E was not rerun and remains skipped because Chromium is unavailable; no browser download was attempted.

## Final completion verification — 2026-12-23

This update supersedes the historical test and build counts above for the current working tree.

- `node --test tests/core.test.cjs`: exit 0; 31 tests passed, 0 failed, 0 skipped. This includes the graph y-bound regression test, 600 unique MathJS cases, the original 500 assignment/closed-form cases, 400 generated parser-equivalence expressions plus 15 explicit valid examples, 200 finite-difference samples, and the finite stack-depth tests.
- Numerical fixture: 600/600 evaluated; 600 unique expression strings; 21 expression families; all five binary operators, unary minus, and all eight supported functions observed in parsed ASTs; maximum relative error 0; no failed cases. Regeneration with seed `0x6ca1c0de` produced the same SHA-256 before and after: `0AC7281C374D54B2F0A33404A51A1C9850F730212F8386DFD8F6136F402F642A`.
- `npm.cmd exec -- tsc --noEmit -p tsconfig.app.json`: exit 0.
- `npm.cmd run lint`: exit 0; no findings.
- `npm.cmd run build`: exit 0; Vite 8.4.4 built 33 modules (JS 248.71 kB, CSS 20.83 kB).
- `npm.cmd run benchmark`: exit 0; Node v26.15.0, two warmups, seven measured runs, median. Results are noisy and are reported in `docs/architecture-and-mathematics.md` as empirical measurements.
- Direct Lean 4.37.0 compiler: exit 0; printed `'postfix_correct' does not depend on any axioms`.
- Chromium availability probe: exit 0; Playwright Chromium executable does not exist. Browser E2E was not run and remains unverified.
- `git diff --check`: exit 0. No references to the old dataset filenames or merge-conflict markers remain. The legacy-named duplicate fixture was confirmed byte-identical to the 600-case fixture, unreferenced, and removed; `README_backup.md` was retained and its merge-conflict markers were resolved.

The graph sampler now validates the final resolved y bounds, including when one side is automatic. The E2E variable-field selector now matches the UI label “Numeric assignments.” Browser execution is still required to verify the complete UI workflow in a Chromium-equipped environment.

## Assignment compliance update — 2026-12-23

This section records the additional R3, R8, and R9 preparation performed after the final completion verification above. Earlier tables in this report are historical and are superseded where counts or tooling differ.

### R3 testing evidence

- **Core tests:** `npm test` ran 34 tests: 34 passed, 0 failed, 0 skipped. The original deterministic numerical and parser/finite-difference tests remain. Three new fast-check properties each ran 200 cases:
  - Parser equivalence, seed `0x4ca1`.
  - Simplification evaluation preservation over generated defined inputs, seed `0x4ca1c0`.
  - Symbolic derivative versus central finite differences, seed `0x4ca1c0de`, step `1e-5`, scaled tolerance `2e-5`.
- **Coverage:** `npm run test:coverage` ran the same 34 tests and exited 0. c8 mapped transpiled JavaScript back to TypeScript through inline source maps; the temporary coverage transpilation directory is removed by the launcher after reporting. Its all-files branch coverage was **87.45%**; a weighted calculation over the 12 `src/core/**/*.ts` entries alone was **87.04%** (477/548 branches), both above the 85% target. Per-file core branch coverage was: `ast.ts` 0% (type-only module with no executed runtime statements), `differentiation.ts` 88.23%, `evaluation.ts` 100%, `graphing.ts` 87.87%, `notation.ts` 97.50%, `persistence.ts` 73.52%, `postfixEvaluation.ts` 74.62%, `simplification.ts` 92.53%, `traversal.ts` 79.31%, `lexer.ts` 97.14%, `recursiveDescent.ts` 92.00%, and `shuntingYard.ts` 81.90%. The target is aggregate; lower per-file values remain visible. `treeLayout.ts` is also reported because the Node harness loads it; it is a component helper, not a core algorithm. Test, generated, reports, build, and dependency files are excluded.
- **Mutation testing:** Stryker targeted `src/core/expression/evaluation.ts` and ran the full TAP test suite for 134 mutants. Result: 133 killed, 1 survived, 0 timed out, 0 no coverage, 0 errors; score **99.25%**. The one survivor only changes the unary operation's diagnostic context string. This is equivalent for valid evaluator inputs because the child evaluator rejects non-finite operands and negation/identity of a finite number cannot become non-finite; consequently that context is never used to raise an error. It remains in the report and was not suppressed. The HTML/JSON Stryker reports are local generated files under ignored `reports/`.
- **Tool versions:** c8 12.0.0, fast-check 4.11.0, `@stryker-mutator/core` 10.1.1, and `@stryker-mutator/tap-runner` 10.1.1 are pinned in `package.json` and `package-lock.json`. The Node test runner remains `node:test`.

### R8 benchmarking evidence

The benchmark now records median and IQR from two warmups and seven measured runs, with reproducible input sizes and runtime/hardware metadata. `npm run benchmark` is the normal command; `npm run benchmark:profile` collects a Node CPU profile with 100 calls per sample. The profile showed lexer tokenization among the sampled hot functions, with character-class regex checks appearing in the original lexer.

One small optimization cycle replaced the digit/dot and ASCII identifier regex checks in the lexer scan loop with equivalent character-code predicates. The baseline was the unchanged lexer at repository revision `faea6c7`; the post-change source was measured with the same benchmark script and environment. For the 200-term (2,289-character) input, lexing median/IQR changed from **0.1307/0.0247 ms** to **0.1035/0.0172 ms** in the recorded runs (about 20.8% lower median). These are single seven-sample runs on one machine, so this is preliminary microbenchmark evidence, not a generalized speedup claim. The existing parser, evaluator, differentiation, and simplification algorithms were not changed for this optimization.

Environment: Windows 10 build 10.0.26300, x64, 12th Gen Intel Core i5-12400F, 12 logical cores, approximately 17.0 GB reported memory; Node v26.15.0, npm 11.21.3, V8 14.6.202.34-node.58, TypeScript 6.0.3, MathJS 15.3.0, Vite 8.4.4. A CPU profile is available locally at `reports/benchmark/core.cpuprofile` and is ignored by Git.

### R9 continuous integration and review process

Added `.github/workflows/ci.yml`, triggered by pushes and pull requests targeting `main`. It runs `npm ci`, core tests, the 85% branch-coverage gate, TypeScript, ESLint, production build, and direct Lean compilation. Added `lean-toolchain` pinned to `leanprover/lean4:v4.37.0`; the proof remains a limited literal/addition model, not a formal verification of the full application. The intended review process is feature branch → pull request → review by another team member → merge to `main`. No claim is made that a second-person review occurred.

### Repository preparation and limits

- `.gitignore` now excludes `README_backup.md` (kept locally), generated Playwright output, reports, Stryker scratch space, coverage output, profiles, build output, dependencies, and local secrets; `.env.example` remains explicitly trackable. `package-lock.json` remains tracked.
- `test-results/.last-run.json` is already staged for deletion in the user's working tree and remains absent locally. No staging state was changed by this update.
- Local `npm ci` failed twice with Windows `EPERM` while unlinking `node_modules/@rolldown/binding-win32-x64-msvc/rolldown-binding.win32-x64-msvc.node`, including an escalated run. A subsequent authorized `npm install --ignore-scripts` restored dependencies, and the testing tools were installed from the lockfile-compatible versions. Therefore local `npm ci` is **not verified**; the clean Ubuntu GitHub runner command is configured but has not been executed remotely.
- The package installation audit reported 8 moderate dependency vulnerabilities. No automated audit fix or lockfile rewrite was attempted to avoid unrelated upgrades.
- Playwright Chromium is not installed, so browser E2E was not run. No runtime was downloaded.

### Evidence status

R3's unit tests, aggregate branch threshold, property testing, and mutation test now have reproducible local evidence. R9's workflow is implemented but has not been exercised by GitHub Actions. R8 now has median/IQR, machine/tool metadata, a CPU profile, and one measured lexer optimization cycle, with the single-machine/noisy-sample limitation stated above. The Lean compiler and `postfix_correct` result remain as documented in the earlier section.

