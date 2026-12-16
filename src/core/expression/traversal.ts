
import type { Expr } from "./ast";

export type TraversalOrder = "preorder" | "inorder" | "postorder";

export function traversalNodes(node: Expr, order: TraversalOrder): Expr[] {
    if (node.type === "Number" || node.type === "Variable") return [node];
    if (node.type === "Unary" || node.type === "Function") {
        const child = node.type === "Unary" ? node.child : node.argument;
        const visited = traversalNodes(child, order);
        return order === "preorder" ? [node, ...visited] : [...visited, node];
    }
    const left = traversalNodes(node.left, order);
    const right = traversalNodes(node.right, order);
    if (order === "preorder") return [node, ...left, ...right];
    if (order === "inorder") return [...left, node, ...right];
    return [...left, ...right, node];
}

// PREORDER: Gốc -> Trái -> Phải
export function preorder(node: Expr): string[] {
    return traversalNodes(node, "preorder").map(nodeLabel);
}

function nodeLabel(node: Expr): string {
    switch (node.type) {
        case "Number": return String(node.value);
        case "Variable": return node.name;
        case "Unary": return node.operator;
        case "Binary": return node.operator;
        case "Function": return node.name;
    }
}

// INORDER: Trái -> Gốc -> Phải
export function inorder(node: Expr): string {
    switch (node.type) {
        case "Number":
            return String(node.value);

        case "Variable":
            return node.name;

        case "Unary":
            return `-${inorder(node.child)}`;

        case "Binary":
            return `(${inorder(node.left)} ${node.operator} ${inorder(node.right)})`;

        case "Function":
            return `${node.name}(${inorder(node.argument)})`;
    }
}

// POSTORDER: Trái -> Phải -> Gốc
export function postorder(node: Expr): string[] {
    return traversalNodes(node, "postorder").map(nodeLabel);
}
