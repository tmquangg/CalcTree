import type { BinaryOperator, Expr } from "./ast";

const precedence: Record<BinaryOperator, number> = {
    "+": 1,
    "-": 1,
    "*": 2,
    "/": 2,
    "^": 4,
};

function needsParentheses(parent: BinaryOperator, child: Expr, side: "left" | "right"): boolean {
    if (child.type === "Unary") return precedence[parent] > 3;
    if (child.type !== "Binary") return false;
    const childPrecedence = precedence[child.operator];
    const parentPrecedence = precedence[parent];
    if (childPrecedence < parentPrecedence) return true;
    if (childPrecedence > parentPrecedence) return false;
    if (parent === "^") return side === "left";
    if (side === "right") return true;
    return parent === "-" || parent === "/";
}

function renderInfix(node: Expr, parent?: BinaryOperator, side?: "left" | "right"): string {
    let result: string;
    switch (node.type) {
        case "Number": result = String(node.value); break;
        case "Variable": result = node.name; break;
        case "Unary": {
            const sign = node.operator === "u-" ? "-" : "+";
            const child = node.child.type === "Binary" ? `(${renderInfix(node.child)})` : renderInfix(node.child);
            result = `${sign}${child}`;
            break;
        }
        case "Function": result = `${node.name}(${renderInfix(node.argument)})`; break;
        case "Binary": {
            const left = renderInfix(node.left, node.operator, "left");
            const right = renderInfix(node.right, node.operator, "right");
            result = `${left} ${node.operator} ${right}`;
            break;
        }
    }
    return parent && side && needsParentheses(parent, node, side) ? `(${result})` : result;
}

export function toInfix(node: Expr): string {
    return renderInfix(node);
}

export function toPrefix(node: Expr): string {
    switch (node.type) {
        case "Number": return String(node.value);
        case "Variable": return node.name;
        case "Unary": return `${node.operator} ${toPrefix(node.child)}`;
        case "Function": return `${node.name} ${toPrefix(node.argument)}`;
        case "Binary": return `${node.operator} ${toPrefix(node.left)} ${toPrefix(node.right)}`;
    }
}

export function toPostfix(node: Expr): string {
    switch (node.type) {
        case "Number": return String(node.value);
        case "Variable": return node.name;
        case "Unary": return `${toPostfix(node.child)} ${node.operator}`;
        case "Function": return `${toPostfix(node.argument)} ${node.name}`;
        case "Binary": return `${toPostfix(node.left)} ${toPostfix(node.right)} ${node.operator}`;
    }
}
