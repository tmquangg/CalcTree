import type { Expr } from "../core/expression/ast";

export const TREE_NODE_WIDTH = 76;
export const TREE_NODE_HEIGHT = 40;
export const TREE_HORIZONTAL_GAP = 32;
export const TREE_VERTICAL_GAP = 38;

const horizontalPadding = 24;
const verticalPadding = 20;
const minimumWidth = 160;

export function getNodeLabel(node: Expr): string {
    switch (node.type) {
        case "Number": return String(node.value);
        case "Variable": return node.name;
        case "Unary": return node.operator === "u-" ? "−" : "+";
        case "Binary": return node.operator;
        case "Function": return node.name;
    }
}

export type PositionedTreeNode = {
    key: string;
    expression: Expr;
    x: number;
    y: number;
    depth: number;
};

export type PositionedTreeEdge = {
    key: string;
    parent: PositionedTreeNode;
    child: PositionedTreeNode;
};

export type ExpressionTreeLayout = {
    width: number;
    height: number;
    nodes: PositionedTreeNode[];
    edges: PositionedTreeEdge[];
};

function childrenOf(expression: Expr): Expr[] {
    switch (expression.type) {
        case "Number":
        case "Variable": return [];
        case "Unary": return [expression.child];
        case "Function": return [expression.argument];
        case "Binary": return [expression.left, expression.right];
    }
}

/** Lay out each AST leaf on an evenly spaced inorder slot and center parents over child roots. */
export function layoutExpressionTree(expression: Expr): ExpressionTreeLayout {
    let leafCount = 0;
    let maximumDepth = 0;
    const nodes: PositionedTreeNode[] = [];
    const edges: PositionedTreeEdge[] = [];
    const contentWidth = (leafTotal: number) => leafTotal * TREE_NODE_WIDTH + Math.max(0, leafTotal - 1) * TREE_HORIZONTAL_GAP;
    let leafStart = horizontalPadding;

    function place(current: Expr, depth: number, key: string): PositionedTreeNode {
        maximumDepth = Math.max(maximumDepth, depth);
        const children = childrenOf(current);
        const childNodes = children.map((child, index) => place(child, depth + 1, `${key}.${index}`));

        let x: number;
        if (childNodes.length === 0) {
            x = leafStart + TREE_NODE_WIDTH / 2 + leafCount * (TREE_NODE_WIDTH + TREE_HORIZONTAL_GAP);
            leafCount++;
        } else {
            x = childNodes.reduce((sum, child) => sum + child.x, 0) / childNodes.length;
        }

        const positioned: PositionedTreeNode = {
            key,
            expression: current,
            x,
            y: verticalPadding + TREE_NODE_HEIGHT / 2 + depth * (TREE_NODE_HEIGHT + TREE_VERTICAL_GAP),
            depth,
        };
        nodes.push(positioned);
        for (const child of childNodes) edges.push({ key: `${key}->${child.key}`, parent: positioned, child });
        return positioned;
    }

    // Count leaves first so the horizontal canvas can be sized before coordinates are assigned.
    function countLeaves(current: Expr): number {
        const children = childrenOf(current);
        return children.length === 0 ? 1 : children.reduce((total, child) => total + countLeaves(child), 0);
    }

    const totalLeaves = countLeaves(expression);
    const width = Math.max(minimumWidth, contentWidth(totalLeaves) + horizontalPadding * 2);
    leafStart = (width - contentWidth(totalLeaves)) / 2;
    place(expression, 0, "root");

    const height = verticalPadding * 2 + TREE_NODE_HEIGHT + maximumDepth * (TREE_NODE_HEIGHT + TREE_VERTICAL_GAP);
    return { width, height, nodes, edges };
}
