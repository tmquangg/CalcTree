# CalcTree architecture and algorithm notes

## Architecture

The application is a Vite/React/TypeScript single-page frontend. The lexer reports token positions; the shunting-yard parser produces postfix tokens, and a stack builder constructs the discriminated `Expr` AST. Pure expression modules provide serialization, traversals, recursive evaluation, graph sampling, differentiation, simplification, and storage data handling. React owns only UI state and SVG/DOM presentation. Local storage persists assignments and up to 50 successful calculation records.

The shunting-yard parser and an independent recursive-descent parser are both implemented. Deterministic generated tests compare their ASTs. Both recursive AST evaluation and postfix stack evaluation are implemented. The parser suite uses a fixed seed; it is reproducible randomized testing, not a property-testing library.

## Grammar (unambiguous recursive-descent form)

```text
sum      := product (('+' | '-') product)*
product  := unary (('*' | '/') unary)*
unary    := ('+' | '-') unary | power
power    := primary ('^' unary)?
primary  := NUMBER
          | IDENTIFIER
          | FUNCTION '(' sum ')'
          | '(' sum ')'
```

The loop productions for sum/product associate left. The optional exponent followed by unary makes exponentiation right-associative and accepts negative exponents. Since unary delegates to power, `-2^2` parses as `-(2^2)`. Function calls are single-argument, as required by the AST and lexer/parser.

## Algorithms and complexity

Let n be AST/token count, h tree height, m graph samples, and k derivative order.

| Algorithm | Method | Time | Extra space |
|---|---|---:|---:|
| Lexing | Scan characters once; emit tokens with source offsets | O(L) | O(n) |
| Shunting-yard | Emit operands, hold operators until precedence/associativity permits pop, then build tree from postfix stack | O(n) | O(n) |
| Tree traversals | Visit each node in preorder/inorder/postorder | O(n) | O(n) output; O(h) recursion |
| Infix / prefix / postfix serialization | Recursively emit node/operator/function forms; infix inserts grouping where needed | O(n) | O(n) output, O(h) stack |
| Evaluation | Recursively evaluate children, then apply the node operation with typed errors | O(n) | O(h) |
| Postfix evaluation | Push operands; unary/functions replace one value; binary operators pop right then left and push one result | O(n) | O(d), where d is maximum stack depth |
| Graph sampling | Evaluate the AST at evenly spaced x values; break paths at failures; derive or use y bounds | O(mn) | O(m) |
| Differentiation | Structural recursion applying calculus rules; repeated order differentiates each intermediate AST | At least O(total intermediate AST size); may grow exponentially by order | O(max intermediate height) recursion, plus result tree |
| Simplification | Single bottom-up pass; rewrite each node once | O(n) | O(h) recursion and output tree |

### Shunting-yard example

For `2 + 3 * 4`, output begins with `2`; `+` waits on the operator stack. `3` is emitted; `*` stays above `+` because it has higher precedence. `4` is emitted, then stack operators pop as `*`, `+`. Postfix is `2 3 4 * +`; the postfix builder combines `3,4,*` first and then combines that subtree with `2,+`.

### Evaluator example

For AST `(x + 2) * 3` with `x=4`, recursively evaluate the left child: `x` gives 4, then `4+2` gives 6. Evaluate right child to 3, then return `6*3=18`. Missing variables, zero divisors, invalid real domains, and non-finite results raise typed errors.

### Postfix evaluator correctness (structural induction)

For a postfix encoding of expression tree T, stack evaluation preserves this invariant after consuming any complete subtree: the stack contains exactly the values of completed subexpressions in left-to-right order, and the top value for T is its mathematical value. A literal or variable pushes exactly its value. For a unary/function node, induction gives its child value at top; applying the matching operation yields the node value. For a binary node, postfix lists the left subtree then right subtree, so induction places the right value above the left value; popping in right-then-left order and applying the operator yields the node value. Thus, for a well-formed postfix expression with defined operations, the final stack has one value equal to the AST evaluation. This proof is informal; it is not Lean-verified.

### Postfix maximum stack depth bound

Define expression-tree height in edges, with a leaf at height 0. For every expression tree of height h, postfix numeric stack depth is at most h+1. Induction: a leaf reaches depth 1. A unary/function node preserves stack depth while its child is processed, so its peak is at most the child's height plus one, no greater than h+1. At a binary node, postfix evaluates the left child to one value, then evaluates the right child with one extra live value below its temporary stack. The right child has height at most h-1, so its peak is at most 1+(h-1+1)=h+1; after the binary operator, one value remains. The left subtree peak is at most h, so the whole peak is at most h+1. The bound is attainable: the right-comb tree `a+(b+(c+d))` has height 3 and postfix `a b c d + + +`, whose stack reaches depth 4. Tests exhaustively check all ordered binary tree shapes with up to seven leaves (197 shapes), plus unary/function wrappers, and right combs through 12 leaves. This finite test supports but does not prove the bound for all trees; the induction argument remains informal.

### Differentiation example

For `x^2 + 3*x`, the sum rule creates derivatives of both children. The power rule yields `2*x^1*1`; the product rule yields `0*x + 3*1`. Conservative simplification gives `2*x + (0*x + 3)`, retaining the zero product so an undefined `x` is not erased. General `u^v` differentiation assumes `u>0`; integer constant powers use `v*u^(v-1)*u'`. The `abs` rule assumes the inner value is nonzero. Arbitrary order is supported operationally, but expression growth and real-domain restrictions remain.

### Simplification termination

The implementation is one recursive postorder pass, not an open-ended rewrite loop. Each recursive call consumes a strict child subtree; the remaining-subtree node count is a well-founded structural measure. A node receives at most one local rewrite after its children return, so no rewrite can restart an ancestor or cycle. The implementation checks that output node count does not exceed input node count. Symbolic zero products and symbolic `1^x` are retained to avoid erasing potentially undefined expressions; numeric instances still fold. The rule `0^0`, symbolic `x^0`, division by zero, and non-finite folds are retained. Termination follows from the structural descent; semantic preservation is domain-qualified for the remaining algebraic rewrites.

## Correctness explanations

### Parser correctness arguments (informal)

The shunting-yard stack contains operators not yet safe to emit; the output contains operands and operators whose precedence/associativity is settled. On encountering an operator, higher-precedence stacked operators (or equal-precedence operators for left-associative input) are emitted first. Right-associative `^` is not popped on equal precedence. Parenthesized regions bound stack popping. Therefore postfix preserves the grammar’s grouping under the configured precedence table, and the postfix builder creates the corresponding ordered operator tree.

For recursive descent, induction on grammar productions shows `primary` builds the corresponding leaf, grouped expression, or function subtree; `power` attaches an exponent with a unary-expression right operand, yielding right associativity; `unary` wraps signs around powers; and the left folds in `product` and `sum` create left-associative trees at successively lower precedence. Thus valid input has a unique tree under this grammar. Deterministic generated tests compare its AST to shunting-yard output for 400 generated expressions and 15 specified valid examples; eight malformed examples are separately checked for recursive-descent syntax errors. These arguments are informal and test-supported, not a machine-checked equivalence proof.

### Recursive evaluator (structural induction)

Assume each child evaluation returns the mathematical value of its subtree (induction hypothesis). For a literal, the evaluator returns the literal itself. For a variable, it returns the assigned value or a defined built-in constant. For unary nodes, applying identity or negation to the correct child value yields the node’s mathematical value. For binary nodes, the induction hypotheses supply both operand values and the selected arithmetic operation yields the node value, when defined. For function nodes, the child value is passed to the corresponding real elementary function, subject to its domain. Thus by structural induction the recursive evaluator returns the expression value whenever the expression is defined and finite. This proof is informal, not Lean-verified.

### Differentiation (structural induction)

For leaves, the constant and selected-variable rules are exact. Assume recursively produced child derivatives are correct. A unary sign preserves or negates the derivative; each binary case applies the sum, difference, product, quotient, or power rule to those child derivatives. A function node uses the listed outer derivative multiplied by the inner derivative (chain rule). Therefore each constructed node represents the derivative on the rule’s domain. This is informal and domain-qualified, not machine-verified.

## Numeric experiment and limitations

`tests/generate-600-expressions.cjs` deterministically creates `tests/fixtures/expressions-600.json` containing 600 unique source strings, using fixed seed `0x6ca1c0de`, 21 expression families, and assignments for two variables. The test compares CalcTree evaluation with independently parsed/evaluated MathJS 15.3.0, translating CalcTree's `ln`/base-10 `log` names to MathJS's corresponding `log`/`log10` functions. It asserts relative error below `1e-12` and reports all failures rather than skipping invalid cases. Coverage includes all five binary operators, unary minus, all eight functions, nested calls and parentheses, right-associative powers, and valid boundary values for tangent, square root, and logarithm. The deterministic derivative experiment uses seed `0xdecafbad`, 200 sample points across polynomial, trigonometric, logarithmic, square-root, and exponential/quotient families. It excludes invalid domains by sampling positive inputs for `ln`/`sqrt` and a range away from the quotient pole; symbolic values are checked to `1e-10` relative-scaled tolerance and central finite differences (step `1e-5`) to `2e-5`. This is reproducible numerical evidence, not proof.

`npm run benchmark` performs two warmups and seven measured runs per operation and reports the median and interquartile range (IQR, Q3 minus Q1 using linear interpolation). It also records Node/npm/V8, TypeScript, MathJS and Vite versions, platform, CPU, logical core count, and memory. The table below is an earlier representative snapshot and is historical; use the current dated R3/R8 evidence in `docs/FINAL_AUDIT_REPORT.md` for the latest results. `npm run benchmark:profile` runs 100 operation iterations per profiler sample using Node's built-in CPU profiler. Timings are local and hardware/process specific.

| Terms | Input chars | Shunting parse | Recursive descent | Evaluation | Differentiation | Simplification |
|---:|---:|---:|---:|---:|---:|---:|
| 10 | 98 | 0.0275 | 0.0269 | 0.0049 | 0.0037 | 0.0072 |
| 50 | 538 | 0.1237 | 0.1037 | 0.0320 | 0.0118 | 0.0358 |
| 100 | 1089 | 0.1428 | 0.0873 | 0.0237 | 0.0258 | 0.0159 |
| 200 | 2289 | 0.3488 | 0.1421 | 0.0472 | 0.0077 | 0.0198 |

These small timings are exploratory empirical observations, not a guarantee and not a formal performance validation for mobile browsers. The non-monotonic samples show measurement noise and runtime effects; asymptotic claims in the table are theoretical.

Finite-difference checks use a deterministic PRNG seed and 200 valid points across five expression families. They compare symbolic values and central differences to known analytic derivatives, excluding singular/domain-invalid regions by construction. They are numerical evidence, not a proof, and do not establish universal derivative accuracy.

## Formalization status

`lean/CalcTreeProof.lean` was compiled using Lean 4.37.0. Its theorem `postfix_correct` proves that for the formal AST fragment of natural-number literals and addition, the encoded postfix token sequence transforms any initial stack into the recursive AST value pushed above that stack. It uses the inductive `PostfixRuns` transition relation (push and binary addition), structural induction over expressions, and a compositional concatenation lemma. Lean's `#print axioms postfix_correct` reports that it does not depend on any axioms. The proof covers the literal/addition fragment only; it does not formalize production floating-point operations, functions, division, parser correctness, or the whole TypeScript implementation. There is no Lake project configuration in this repository, so verification used direct Lean invocation: `lean lean/CalcTreeProof.lean`.
