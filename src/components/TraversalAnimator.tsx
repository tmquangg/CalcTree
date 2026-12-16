import { useEffect, useMemo, useRef, useState } from "react";
import type { Expr } from "../core/expression/ast";
import { traversalNodes, type TraversalOrder } from "../core/expression/traversal";
import ExpressionTree from "./ExpressionTree";
import { getNodeLabel } from "./treeLayout";
import "./TraversalAnimator.css";

type TraversalMode = "Preorder" | "Inorder" | "Postorder";

const traversalOrders: Record<TraversalMode, TraversalOrder> = {
    Preorder: "preorder",
    Inorder: "inorder",
    Postorder: "postorder",
};

type Props = {
    node: Expr;
};

export default function TraversalAnimator({ node }: Props) {
    const [mode, setMode] = useState<TraversalMode>("Preorder");
    const [step, setStep] = useState(0);
    const [isPlaying, setIsPlaying] = useState(false);
    const stepRef = useRef(0);

    const traversal = useMemo(() => traversalNodes(node, traversalOrders[mode]), [node, mode]);
    const currentStep = Math.min(step, traversal.length - 1);
    const currentNode = traversal[currentStep] ?? null;
    const visitedNodes = useMemo(() => new Set(traversal.slice(0, currentStep)), [traversal, currentStep]);
    const progress = traversal.length === 0 ? 0 : ((currentStep + 1) / traversal.length) * 100;

    useEffect(() => {
        if (!isPlaying) return;

        const timer = window.setInterval(() => {
            const nextStep = Math.min(stepRef.current + 1, traversal.length - 1);
            stepRef.current = nextStep;
            setStep(nextStep);
            if (nextStep >= traversal.length - 1) setIsPlaying(false);
        }, 1000);

        return () => window.clearInterval(timer);
    }, [isPlaying, traversal.length]);

    function nextStep() {
        setIsPlaying(false);
        const nextStep = Math.min(stepRef.current + 1, traversal.length - 1);
        stepRef.current = nextStep;
        setStep(nextStep);
    }

    function previousStep() {
        setIsPlaying(false);
        const previousStep = Math.max(stepRef.current - 1, 0);
        stepRef.current = previousStep;
        setStep(previousStep);
    }

    function reset() {
        setIsPlaying(false);
        stepRef.current = 0;
        setStep(0);
    }

    function togglePlay() {
        if (isPlaying) {
            setIsPlaying(false);
            return;
        }
        if (stepRef.current >= traversal.length - 1) {
            stepRef.current = 0;
            setStep(0);
        }
        setIsPlaying(true);
    }

    function changeMode(nextMode: TraversalMode) {
        if (mode === nextMode) return;
        setMode(nextMode);
        stepRef.current = 0;
        setStep(0);
        setIsPlaying(false);
    }

    return (
        <section className="traversal-panel" aria-labelledby="traversal-heading">
            <div className="traversal-heading-row">
                <div>
                    <p className="traversal-eyebrow">Explore the AST</p>
                    <h2 id="traversal-heading">Traversal</h2>
                </div>
                <span className="traversal-count">{traversal.length} nodes</span>
            </div>

            <div className="traversal-modes" role="group" aria-label="Traversal order">
                {(["Preorder", "Inorder", "Postorder"] as const).map(item => (
                    <button
                        key={item}
                        type="button"
                        className={mode === item ? "selected" : ""}
                        aria-pressed={mode === item}
                        onClick={() => changeMode(item)}
                    >
                        {item}
                    </button>
                ))}
            </div>

            <ExpressionTree node={node} highlightedNode={currentNode} visitedNodes={visitedNodes} />

            <div className="traversal-progress" role="progressbar" aria-label="Traversal progress" aria-valuemin={0} aria-valuemax={traversal.length} aria-valuenow={currentStep + 1}>
                <span style={{ width: `${progress}%` }} />
            </div>

            <div className="traversal-status" aria-live="polite">
                <p className="traversal-step">Step <strong>{currentStep + 1}</strong> of <strong>{traversal.length}</strong></p>
                <p className="traversal-current">Current node <strong>{currentNode ? getNodeLabel(currentNode) : "—"}</strong></p>
            </div>

            <div className="traversal-controls" role="group" aria-label="Traversal playback controls">
                <button type="button" onClick={reset}>Reset</button>
                <button type="button" onClick={previousStep} disabled={step === 0}>Previous</button>
                <button type="button" className="play-control" onClick={togglePlay}>{isPlaying ? "Pause" : "Play"}</button>
                <button type="button" onClick={nextStep} disabled={step >= traversal.length - 1}>Next</button>
            </div>

            <div className="traversal-result">
                <p className="traversal-result-label">Traversal order</p>
                <div className="traversal-list" aria-label={`${mode} node order`}>
                    {traversal.map((item, index) => {
                        const state = index === currentStep ? "current" : index < currentStep ? "visited" : "unvisited";
                        return (
                            <span key={index} className={`traversal-token traversal-token--${state}`} aria-current={index === currentStep ? "step" : undefined}>
                                {getNodeLabel(item)}
                            </span>
                        );
                    })}
                </div>
            </div>
        </section>
    );
}
