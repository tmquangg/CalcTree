import type { Expr } from "../core/expression/ast";
import { getNodeLabel, layoutExpressionTree, TREE_NODE_HEIGHT, TREE_NODE_WIDTH } from "./treeLayout";
import "./ExpressionTree.css";

type Props = {
    node: Expr;
    highlightedNode?: Expr | null;
    visitedNodes?: ReadonlySet<Expr>;
};

export default function ExpressionTree({ node, highlightedNode = null, visitedNodes = new Set<Expr>() }: Props) {
    const layout = layoutExpressionTree(node);

    return (
        <div className="tree-viewport" aria-label="Scrollable expression tree">
            <svg
                className="expression-tree-svg"
                width={layout.width}
                height={layout.height}
                viewBox={`0 0 ${layout.width} ${layout.height}`}
                role="img"
                aria-label="Expression tree diagram"
            >
                <g className="tree-edges" aria-hidden="true">
                    {layout.edges.map(edge => {
                        const state = edge.child.expression === highlightedNode
                            ? "current"
                            : visitedNodes.has(edge.child.expression) ? "visited" : "unvisited";
                        const startY = edge.parent.y + TREE_NODE_HEIGHT / 2;
                        const endY = edge.child.y - TREE_NODE_HEIGHT / 2;
                        const controlY = (startY + endY) / 2;
                        return (
                            <path
                                key={edge.key}
                                className={`tree-edge tree-edge--${state}`}
                                d={`M ${edge.parent.x} ${startY} C ${edge.parent.x} ${controlY}, ${edge.child.x} ${controlY}, ${edge.child.x} ${endY}`}
                            />
                        );
                    })}
                </g>
                <g className="tree-nodes">
                    {layout.nodes.map(positioned => {
                        const expression = positioned.expression;
                        const isCurrent = expression === highlightedNode;
                        const isVisited = visitedNodes.has(expression) && !isCurrent;
                        const kind = expression.type === "Number" || expression.type === "Variable" ? "operand" : "operator";
                        const label = getNodeLabel(expression);
                        const labelSize = Math.min(64, Math.max(8, label.length * 7));
                        return (
                            <g
                                key={positioned.key}
                                className={`tree-node tree-node--${kind}${isVisited ? " tree-node--visited" : ""}${isCurrent ? " tree-node--current" : ""}`}
                                transform={`translate(${positioned.x} ${positioned.y})`}
                                aria-label={`${isCurrent ? "Current" : isVisited ? "Visited" : "Unvisited"} node ${label}`}
                            >
                                <rect x={-TREE_NODE_WIDTH / 2} y={-TREE_NODE_HEIGHT / 2} width={TREE_NODE_WIDTH} height={TREE_NODE_HEIGHT} rx="10" />
                                <text
                                    textAnchor="middle"
                                    dominantBaseline="central"
                                    textLength={label.length > 9 ? labelSize : undefined}
                                    lengthAdjust={label.length > 9 ? "spacingAndGlyphs" : undefined}
                                >
                                    {label}
                                </text>
                            </g>
                        );
                    })}
                </g>
            </svg>
        </div>
    );
}
