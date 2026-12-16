import type { BinaryOperator, Expr } from "./ast";

const number = (value: number): Expr => ({ type: "Number", value });
const binary = (operator: BinaryOperator, left: Expr, right: Expr): Expr => ({ type: "Binary", operator, left, right });

export function expressionSize(node: Expr): number {
    switch (node.type) {
        case "Number": case "Variable": return 1;
        case "Unary": return 1 + expressionSize(node.child);
        case "Function": return 1 + expressionSize(node.argument);
        case "Binary": return 1 + expressionSize(node.left) + expressionSize(node.right);
    }
}

function isNumber(node: Expr, value?: number): node is Extract<Expr, { type: "Number" }> {
    return node.type === "Number" && (value === undefined || node.value === value);
}

function rewrite(node: Expr): Expr {
    if (node.type === "Number" || node.type === "Variable") return node;
    if (node.type === "Unary") {
        const child = rewrite(node.child);
        if (node.operator === "u+" ) return child;
        if (isNumber(child)) return number(-child.value);
        if (child.type === "Unary" && child.operator === "u-") return child.child;
        return { ...node, child };
    }
    if (node.type === "Function") {
        const argument = rewrite(node.argument);
        return { ...node, argument };
    }

    const left = rewrite(node.left);
    const right = rewrite(node.right);
    const op = node.operator;
    if (isNumber(left) && isNumber(right) && !(op === "^" && left.value === 0 && right.value === 0)) {
        const value = op === "+" ? left.value + right.value
            : op === "-" ? left.value - right.value
            : op === "*" ? left.value * right.value
            : op === "/" ? right.value === 0 ? NaN : left.value / right.value
            : left.value ** right.value;
        if (Number.isFinite(value)) return number(value);
    }

    if (op === "+") {
        if (isNumber(left, 0)) return right;
        if (isNumber(right, 0)) return left;
    }
    if (op === "-") {
        if (isNumber(right, 0)) return left;
        if (isNumber(left, 0)) return { type: "Unary", operator: "u-", child: right };
    }
    if (op === "*") {
        if (isNumber(left, 1)) return right;
        if (isNumber(right, 1)) return left;
        // Keep symbolic zero products: the other operand may be undefined
        // (for example, an unassigned variable or an invalid function call).
    }
    if (op === "/" && isNumber(right, 1)) return left;
    if (op === "^") {
        if (isNumber(right, 1)) return left;
        // x^0 is reduced only for a literal non-zero base; 0^0 and symbolic
        // bases retain their domain-sensitive form.
        if (isNumber(right, 0) && isNumber(left) && left.value !== 0) return number(1);
        // A literal base of 1 does not make an undefined exponent defined.
    }
    return binary(op, left, right);
}

export function simplify(expression: Expr): Expr {
    const result = rewrite(expression);
    if (expressionSize(result) > expressionSize(expression)) {
        throw new Error("Simplification rewrite increased expression size.");
    }
    return result;
}
