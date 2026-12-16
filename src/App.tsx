import { useEffect, useMemo, useState } from "react";
import { tokenize } from "./core/lexer/lexer";
import { toPostfix as parsePostfix, buildExpressionTree } from "./core/parser/shuntingYard";
import type { Expr } from "./core/expression/ast";
import { evaluate, EvaluationError } from "./core/expression/evaluation";
import { differentiate } from "./core/expression/differentiation";
import { simplify } from "./core/expression/simplification";
import { toInfix, toPrefix, toPostfix } from "./core/expression/notation";
import { clearHistory, createMemoryStorage, loadAssignments, loadHistory, parseAssignments, saveAssignments, saveHistory, storageOrFallback, type CalculationRecord } from "./core/expression/persistence";
import TraversalAnimator from "./components/TraversalAnimator";
import FunctionGraph from "./components/FunctionGraph";
import "./App.css";

const fallbackStorage = createMemoryStorage();

const sectionLinks = [
    { href: "#expression-section", label: "Expression", icon: "M4 14c2-7 4-7 6 0s4 7 6 0" },
    { href: "#variables-section", label: "Variables", icon: "M4 5h12M4 10h12M4 15h12" },
    { href: "#result-section", label: "Result", icon: "M5 10h10M10 5v10" },
    { href: "#calculus-section", label: "Calculus", icon: "m3 14 4-8 4 8 3-5 3 5" },
    { href: "#tree-section", label: "Expression tree", icon: "M10 4v4m0 0H6m4 0h4M6 8v3m8-3v3M6 11H4m2 0h2m6-3v3m-2 0h4" },
    { href: "#graph-section", label: "Function graph", icon: "M4 15V5m0 10h12m-10-2 3-3 3 2 4-5" },
    { href: "#history-section", label: "History", icon: "M4 6v4h4m-3-1a6 6 0 1 1 1 5m4-7v3l2 1" },
] as const;

function appStorage() {
    return storageOrFallback(() => window.localStorage, fallbackStorage);
}

function App() {
    const [input, setInput] = useState("(3 + 5) * 2");
    const [assignments, setAssignments] = useState(() => loadAssignments(appStorage()));
    const [history, setHistory] = useState<CalculationRecord[]>(() => loadHistory(appStorage()));
    const [derivativeVariable, setDerivativeVariable] = useState("x");
    const [derivativeOrder, setDerivativeOrder] = useState(1);

    const parsed = useMemo(() => {
        try {
            const tree = buildExpressionTree(parsePostfix(tokenize(input)));
            return { tree, error: null } as const;
        } catch (error) {
            return { tree: null, error: error instanceof Error ? error.message : String(error) } as const;
        }
    }, [input]);
    const parsedAssignments = useMemo(() => parseAssignments(assignments), [assignments]);
    const variables = parsedAssignments.values;
    const evaluation = useMemo(() => {
        if (!parsed.tree || parsedAssignments.error) return { result: null, error: parsedAssignments.error };
        try { return { result: evaluate(parsed.tree, variables), error: null }; }
        catch (error) { return { result: null, error: error instanceof EvaluationError ? error.message : "Unable to evaluate this expression." }; }
    }, [parsed.tree, parsedAssignments.error, variables]);
    const derived = useMemo(() => {
        if (!parsed.tree) return null;
        try { return simplify(differentiate(parsed.tree, derivativeVariable, derivativeOrder)); }
        catch { return null; }
    }, [parsed.tree, derivativeVariable, derivativeOrder]);
    const simplified = useMemo(() => parsed.tree ? simplify(parsed.tree) : null, [parsed.tree]);

    useEffect(() => { saveAssignments(appStorage(), assignments); }, [assignments]);
    useEffect(() => {
        if (!parsed.tree || evaluation.result === null || parsed.error || parsedAssignments.error) return;
        const record: CalculationRecord = { id: `${Date.now()}-${input}`, expression: input, assignments, result: evaluation.result, createdAt: Date.now() };
        const timer = window.setTimeout(() => setHistory(current => {
            const previous = current[0];
            if (previous?.expression === input && previous.assignments === assignments && previous.result === evaluation.result) return current;
            const updated = [record, ...current].slice(0, 50);
            saveHistory(appStorage(), updated);
            return updated;
        }), 0);
        return () => window.clearTimeout(timer);
    }, [input, assignments, evaluation.result, parsed.tree, parsed.error, parsedAssignments.error]);

    function reuseRecord(record: CalculationRecord) {
        setInput(record.expression);
        setAssignments(record.assignments);
    }
    function clearCalculationHistory() {
        clearHistory(appStorage());
        setHistory([]);
    }

    return <div className="app-layout">
        <aside className="app-sidebar">
            <a className="brand-lockup" href="#expression-section" aria-label="CalcTree workspace">
                <span className="brand-mark" aria-hidden="true"><span /><span /><span /></span>
                <span className="brand-copy"><strong>CalcTree</strong><small>Scientific workspace</small></span>
            </a>
            <p className="sidebar-label">WORKSPACE</p>
            <nav className="section-nav" aria-label="Workspace sections">
                {sectionLinks.map(item => <a key={item.href} href={item.href} className="section-nav-link">
                    <span className="nav-icon" aria-hidden="true"><svg viewBox="0 0 20 20"><path d={item.icon} /></svg></span><span>{item.label}</span>
                </a>)}
            </nav>
            <div className="sidebar-footer"><span className="status-indicator" />Interactive expression lab</div>
        </aside>

        <main className="app-shell">
            <header className="app-header">
                <div className="header-copy">
                    <p className="eyebrow">CALCTREE / WORKSPACE</p>
                    <h1>Expression workspace</h1>
                    <p className="header-note">Build an expression, inspect its structure, and explore its behavior.</p>
                </div>
                <div className="header-badge"><span className="status-indicator" />Scientific computing</div>
            </header>

            <section id="workspace" className="workspace-grid" aria-label="Calculator workspace">
                <section id="expression-section" className="panel input-panel" aria-labelledby="expression-heading">
                    <div className="panel-heading"><div><h2 id="expression-heading">Expression</h2></div><span className="panel-symbol">ƒ(x)</span></div>
                    <label htmlFor="expression-input">Infix expression</label>
                    <input id="expression-input" className="expression-input" value={input} onChange={event => setInput(event.target.value)} aria-invalid={Boolean(parsed.error)} aria-describedby={parsed.error ? "parse-error" : "expression-help"} />
                    <p id="expression-help" className="help-text">Use operators, parentheses, variables, and supported functions.</p>
                    {parsed.error && <p id="parse-error" className="error-message" role="alert">{parsed.error}</p>}
                    <div className="notation-list"><div className="subsection-heading"><h3>Notation</h3></div>
                        {parsed.tree ? <dl className="notation-grid">
                            <div className="notation-item"><dt>Infix</dt><dd>{toInfix(parsed.tree)}</dd></div>
                            <div className="notation-item"><dt>Prefix</dt><dd>{toPrefix(parsed.tree)}</dd></div>
                            <div className="notation-item"><dt>Postfix</dt><dd>{toPostfix(parsed.tree)}</dd></div>
                        </dl> : <p className="muted">Notation appears when the expression is valid.</p>}
                    </div>
                </section>

                <section id="variables-section" className="panel variables-panel" aria-labelledby="variables-heading">
                    <div className="panel-heading"><div><h2 id="variables-heading">Variables</h2></div><span className="panel-symbol">x, y</span></div>
                    <label htmlFor="variable-assignments">Numeric assignments</label>
                    <textarea id="variable-assignments" value={assignments} onChange={event => setAssignments(event.target.value)} rows={4} placeholder={'x = 2\ny = 3'} aria-invalid={Boolean(parsedAssignments.error)} />
                    <p className="help-text">One assignment per line. <span className="constant-note">Constants pi and e are available and can be overridden.</span></p>
                    {parsedAssignments.error && <p className="error-message" role="alert">{parsedAssignments.error}</p>}
                </section>

                <section id="result-section" className="panel result-panel" aria-live="polite" aria-labelledby="result-heading">
                    <div className="panel-heading"><div><h2 id="result-heading">Result</h2></div><span className="result-caption">Current value</span></div>
                    {parsed.error ? <p className="muted result-message">Fix the expression to evaluate it.</p>
                        : evaluation.error ? <p className="error-message result-message" role="alert">{evaluation.error}</p>
                        : <output className="result-value">{String(evaluation.result)}</output>}
                    <p className="result-footnote">Updates with the expression and assignments</p>
                </section>

                <section id="calculus-section" className="panel calculus-panel" aria-labelledby="calculus-heading">
                    <div className="panel-heading"><div><h2 id="calculus-heading">Calculus</h2></div><span className="panel-symbol">d / dx</span></div>
                    <div className="derivative-controls">
                        <label>Variable <input value={derivativeVariable} onChange={event => setDerivativeVariable(event.target.value)} /></label>
                        <label>Order <input type="number" min={0} max={10} value={derivativeOrder} onChange={event => setDerivativeOrder(Math.max(0, Math.min(10, Number(event.target.value))))} /></label>
                    </div>
                    <div className="calculus-results">
                        <div className="calculus-output"><h3>Derivative</h3><p>{derived ? toInfix(derived) : "Available for valid expressions."}</p></div>
                        <div className="calculus-output"><h3>Simplified expression</h3><p>{simplified ? toInfix(simplified) : "Available for valid expressions."}</p></div>
                    </div>
                </section>

                <section id="tree-section" className="panel tree-panel" aria-labelledby="tree-heading">
                    <div className="panel-heading tree-panel-heading"><div><h2 id="tree-heading">Expression tree</h2></div><span className="panel-description">Explore nodes by traversal order</span></div>
                    {parsed.tree ? <TreeAndTraversal expression={input} tree={parsed.tree} /> : <p className="muted">The tree appears when the expression is valid.</p>}
                </section>

                <section id="graph-section" className="panel graph-panel"><FunctionGraph expression={parsed.tree} variables={variables} error={parsedAssignments.error ?? parsed.error} /></section>

                <section id="history-section" className="panel history-panel" aria-labelledby="history-heading">
                    <div className="section-heading"><div><h2 id="history-heading">History</h2></div><button className="clear-history-button" type="button" onClick={clearCalculationHistory} disabled={!history.length}>Clear</button></div>
                    {!history.length ? <p className="muted history-empty">Successful calculations appear here.</p> : <ol>{history.map(record => <li key={record.id}><button className="history-entry" type="button" onClick={() => reuseRecord(record)}><span className="history-expression">{record.expression}</span><strong className="history-result">{String(record.result)}</strong></button><small>{record.assignments || "No assignments"}</small></li>)}</ol>}
                </section>
            </section>
        </main>
    </div>;
}

function TreeAndTraversal({ expression, tree }: { expression: string; tree: Expr }) {
    return <TraversalAnimator key={expression} node={tree} />;
}

export default App;
