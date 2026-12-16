import { useMemo, useState } from "react";
import type { Expr } from "../core/expression/ast";
import type { VariableEnvironment } from "../core/expression/evaluation";
import { sampleGraph } from "../core/expression/graphing";
import "./FunctionGraph.css";

type Props = { expression: Expr | null; variables: VariableEnvironment; error?: string | null };
const width = 720;
const height = 320;
const margin = 28;

export default function FunctionGraph({ expression, variables, error }: Props) {
    const [xMin, setXMin] = useState(-10);
    const [xMax, setXMax] = useState(10);
    const [yMinInput, setYMinInput] = useState("");
    const [yMaxInput, setYMaxInput] = useState("");
    const [samples, setSamples] = useState(401);
    const graph = useMemo(() => {
        if (!expression) return null;
        try {
            return { data: sampleGraph(expression, variables, { xMin, xMax, samples, yMin: yMinInput === "" ? undefined : Number(yMinInput), yMax: yMaxInput === "" ? undefined : Number(yMaxInput) }), error: null };
        } catch (cause) {
            return { data: null, error: cause instanceof Error ? cause.message : "Invalid graph range." };
        }
    }, [expression, variables, xMin, xMax, samples, yMinInput, yMaxInput]);

    const path = graph?.data?.points.reduce<{ paths: string[]; active: string[] }>((acc, point) => {
        if (point.y === null || point.y < graph.data!.yMin || point.y > graph.data!.yMax) {
            if (acc.active.length) acc.paths.push(acc.active.join(" "));
            acc.active = [];
            return acc;
        }
        const x = margin + (point.x - xMin) / (xMax - xMin) * (width - 2 * margin);
        const y = height - margin - (point.y - graph.data!.yMin) / (graph.data!.yMax - graph.data!.yMin) * (height - 2 * margin);
        acc.active.push(`${acc.active.length ? "L" : "M"}${x.toFixed(2)},${y.toFixed(2)}`);
        return acc;
    }, { paths: [], active: [] });
    if (path?.active.length) path.paths.push(path.active.join(" "));
    const data = graph?.data;
    const zeroX = data && data.xMin <= 0 && data.xMax >= 0 ? margin + (0 - xMin) / (xMax - xMin) * (width - 2 * margin) : null;
    const zeroY = data && data.yMin <= 0 && data.yMax >= 0 ? height - margin - (0 - data.yMin) / (data.yMax - data.yMin) * (height - 2 * margin) : null;

    return <section className="function-graph" aria-labelledby="graph-heading">
        <div className="graph-header">
            <div><h2 id="graph-heading">Function graph</h2><p className="graph-subtitle">Sampled values across the selected domain</p></div>
            <span className="graph-symbol" aria-hidden="true">x–y</span>
        </div>
        <div className="graph-controls">
            <label>x min <input type="number" value={xMin} onChange={event => setXMin(Number(event.target.value))} /></label>
            <label>x max <input type="number" value={xMax} onChange={event => setXMax(Number(event.target.value))} /></label>
            <label>y min <input type="number" placeholder="auto" value={yMinInput} onChange={event => setYMinInput(event.target.value)} /></label>
            <label>y max <input type="number" placeholder="auto" value={yMaxInput} onChange={event => setYMaxInput(event.target.value)} /></label>
            <label>Samples <input type="number" min={2} max={10001} value={samples} onChange={event => setSamples(Number(event.target.value))} /></label>
        </div>
        {error ? <p role="status" className="graph-error">{error}</p> : graph?.error ? <p role="status" className="graph-error">{graph.error}</p> : !expression ? <p>Enter a valid expression to draw its graph.</p> : <div className="graph-canvas">
            <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`Graph over x from ${xMin} to ${xMax}`}>
                {zeroY !== null && <line x1={margin} x2={width - margin} y1={zeroY} y2={zeroY} className="graph-axis" />}
                {zeroX !== null && <line x1={zeroX} x2={zeroX} y1={margin} y2={height - margin} className="graph-axis" />}
                {path?.paths.map((segment, index) => <path key={index} d={segment} className="graph-line" />)}
            </svg>
            <div className="graph-range">x: {xMin} to {xMax} · y: {data?.yMin.toPrecision(4)} to {data?.yMax.toPrecision(4)}</div>
        </div>}
    </section>;
}
