import type { Expr, FunctionName } from "./ast";

const number = (value: number): Expr => ({ type: "Number", value });
const unary = (operator: "u+" | "u-", child: Expr): Expr => ({ type: "Unary", operator, child });
const binary = (operator: "+" | "-" | "*" | "/" | "^", left: Expr, right: Expr): Expr => ({ type: "Binary", operator, left, right });
const fn = (name: FunctionName, argument: Expr): Expr => ({ type: "Function", name, argument });

function derivative(node: Expr, withRespectTo: string): Expr {
    switch (node.type) {
        case "Number": return number(0);
        case "Variable": return number(node.name === withRespectTo && node.name !== "pi" && node.name !== "e" ? 1 : 0);
        case "Unary": return unary(node.operator, derivative(node.child, withRespectTo));
        case "Binary": {
            const u = node.left, v = node.right;
            const du = derivative(u, withRespectTo), dv = derivative(v, withRespectTo);
            switch (node.operator) {
                case "+": return binary("+", du, dv);
                case "-": return binary("-", du, dv);
                case "*": return binary("+", binary("*", du, v), binary("*", u, dv));
                case "/": return binary("/", binary("-", binary("*", du, v), binary("*", u, dv)), binary("^", v, number(2)));
                case "^": {
                    if (v.type === "Number" && Number.isInteger(v.value)) {
                        if (v.value === 0) return number(0);
                        return binary("*", binary("*", number(v.value), binary("^", u, number(v.value - 1))), du);
                    }
                    return binary("*", node, binary("+", binary("*", dv, fn("ln", u)), binary("*", v, binary("/", du, u))));
                }
            }
            throw new Error("Unsupported binary operator.");
        }
        case "Function": {
            const u = node.argument;
            const du = derivative(u, withRespectTo);
            let outer: Expr;
            switch (node.name) {
                case "sin": outer = fn("cos", u); break;
                case "cos": outer = unary("u-", fn("sin", u)); break;
                case "tan": outer = binary("/", number(1), binary("^", fn("cos", u), number(2))); break;
                case "sqrt": outer = binary("/", number(1), binary("*", number(2), fn("sqrt", u))); break;
                case "ln": outer = binary("/", number(1), u); break;
                case "log": outer = binary("/", number(1), binary("*", u, number(Math.LN10))); break;
                case "exp": outer = fn("exp", u); break;
                case "abs": outer = binary("/", u, fn("abs", u)); break;
            }
            return binary("*", outer, du);
        }
    }
}

/** Differentiate repeatedly. The order must be a non-negative integer. */
export function differentiate(expression: Expr, withRespectTo = "x", order = 1): Expr {
    if (!Number.isInteger(order) || order < 0) throw new RangeError("Derivative order must be a non-negative integer.");
    let result = expression;
    for (let i = 0; i < order; i++) result = derivative(result, withRespectTo);
    return result;
}
