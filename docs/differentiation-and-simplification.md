# Symbolic differentiation and simplification

## Differentiation

`differentiate(expr, variable, order)` recursively constructs a new AST. Constants (including `pi` and `e`) differentiate to zero; the selected variable differentiates to one and other variables to zero. Sums, differences, products, quotients, unary signs, and the supported elementary functions use their standard chain and algebraic rules. Repeated differentiation applies the first derivative operation `order` times. Its time and space costs are proportional to the sum of the AST sizes of the intermediate derivatives; expressions can grow rapidly with derivative order.

For `u^v`, a constant integer exponent uses `v*u^(v-1)*u'`, valid for real bases under the usual power-function domain. Other exponents use `u^v * (v' ln(u) + v*u'/u)`, which assumes `u > 0`. `d(abs(u)) = u/abs(u)*u'` is valid only where `u != 0`; at zero, `abs` may not be differentiable. Derivative ASTs do not encode these domain restrictions, so users must respect them when evaluating results.

The implementation is justified by structural induction: leaves use the constant/variable rules; unary nodes apply linearity; binary nodes use the sum, difference, product, quotient, or power rule to already-correct child derivatives; function nodes apply the chain rule to the supported outer derivative and the recursively correct inner derivative. This is an informal mathematical argument, not a machine-checked proof.

Example: for `x^2 + 3*x`, the recursive rules produce `2*x^1*1 + (0*x + 3*1)`. Conservative simplification gives `2*x + (0*x + 3)`: it folds the numeric products but retains `0*x` because `x` might be undefined.

## Simplification

` simplify(expr)` (without the leading space) performs one bottom-up rewrite pass. It folds finite numeric operations and applies unary-sign, neutral-element, and power rules. Numeric zero products fold through constant evaluation, while symbolic zero products remain intact to preserve possible evaluation errors. Symbolic `1^x` also remains intact; numeric instances still fold. It leaves division by zero and non-finite constant results intact, as well as symbolic `x^0` and `0^0`, to respect domain uncertainty.

Termination follows directly from the implementation structure: each recursive call descends to a strict child of a finite AST, and each node is rewritten at most once after its children return. There is no rewrite loop and no rule restarts traversal. The structural recursion measure is the remaining subtree node count; it decreases on each recursive call. Output size is no greater than input size for the implemented rules, and work is O(n) time and O(h) call-stack space for n nodes and height h.

The conservative zero-product and unit-base rules no longer erase potentially undefined operands. The remaining symbolic identities retain their nonnumeric operand subtree (for example, `x + 0 -> x` and `0 - x -> -x`), while finite constant folding only applies after both operands have become numeric. Division by zero, invalid function calls, and non-finite results are not folded away. The simplifier does not perform distribution, factorization, or symbolic cancellation.

For an oral explanation, describe the AST recursion, explain why each derivative constructor matches a calculus rule, state the domain assumptions for power and absolute value, then explain that simplification terminates because it is a single postorder pass with no cyclic rewrite loop.
