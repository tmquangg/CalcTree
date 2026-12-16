import type { Expr } from "./ast";
import { evaluate, type VariableEnvironment } from "./evaluation";

export type GraphOptions = {
    xMin: number;
    xMax: number;
    samples?: number;
    yMin?: number;
    yMax?: number;
    variable?: string;
};
export type GraphPoint = { x: number; y: number | null };
export type GraphData = { points: GraphPoint[]; xMin: number; xMax: number; yMin: number; yMax: number };

export function sampleGraph(expression: Expr, variables: VariableEnvironment, options: GraphOptions): GraphData {
    const { xMin, xMax } = options;
    const samples = options.samples ?? 401;
    if (!Number.isFinite(xMin) || !Number.isFinite(xMax) || xMin >= xMax) throw new RangeError("Graph x range must be finite and increasing.");
    if (!Number.isInteger(samples) || samples < 2 || samples > 10001) throw new RangeError("Graph samples must be an integer between 2 and 10001.");
    if ((options.yMin !== undefined && !Number.isFinite(options.yMin)) || (options.yMax !== undefined && !Number.isFinite(options.yMax))) throw new RangeError("Graph y range values must be finite.");
    if (options.yMin !== undefined && options.yMax !== undefined && options.yMin >= options.yMax) throw new RangeError("Graph y range must be increasing.");

    const variable = options.variable ?? "x";
    const points: GraphPoint[] = [];
    const values: number[] = [];
    for (let i = 0; i < samples; i++) {
        const x = xMin + (xMax - xMin) * i / (samples - 1);
        let y: number | null;
        try {
            const value = evaluate(expression, { ...variables, [variable]: x });
            y = Number.isFinite(value) ? value : null;
        } catch {
            y = null;
        }
        points.push({ x, y });
        if (y !== null) values.push(y);
    }
    let yMin = options.yMin ?? (values.length ? Math.min(...values) : -1);
    let yMax = options.yMax ?? (values.length ? Math.max(...values) : 1);
    if (options.yMin === undefined && options.yMax === undefined) {
        if (yMin === yMax) { yMin -= 1; yMax += 1; }
        else {
            const padding = (yMax - yMin) * 0.08;
            yMin -= padding;
            yMax += padding;
        }
    } else if (yMin === yMax) {
        throw new RangeError("Graph y range must have non-zero height.");
    }
    return { points, xMin, xMax, yMin, yMax };
}
