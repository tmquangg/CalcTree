import type { Expr, FunctionName } from "./ast";

export type VariableEnvironment = Readonly<Record<string, number>>;
export type EvaluationErrorCode = "UNDEFINED_VARIABLE" | "DIVISION_BY_ZERO" | "INVALID_DOMAIN" | "NON_FINITE_RESULT" | "INVALID_POSTFIX";

export class EvaluationError extends Error {
    public readonly code: EvaluationErrorCode;
    public readonly variable?: string;
    constructor(message: string, code: EvaluationErrorCode, variable?: string) {
        super(message);
        this.name = "EvaluationError";
        this.code = code;
        this.variable = variable;
    }
}

function finite(value: number, context: string): number {
    if (!Number.isFinite(value)) {
        throw new EvaluationError(`The result of ${context} is not a finite real number.`, "NON_FINITE_RESULT");
    }
    return value;
}

function evaluateFunction(name: FunctionName, value: number): number {
    if ((name === "sqrt" && value < 0) || ((name === "ln" || name === "log") && value <= 0)) {
        throw new EvaluationError(`${name} is undefined for ${value} in the real numbers.`, "INVALID_DOMAIN");
    }
    const result = name === "sin" ? Math.sin(value)
        : name === "cos" ? Math.cos(value)
        : name === "tan" ? Math.tan(value)
        : name === "sqrt" ? Math.sqrt(value)
        : name === "ln" ? Math.log(value)
        : name === "log" ? Math.log10(value)
        : name === "exp" ? Math.exp(value)
        : Math.abs(value);
    return finite(result, `${name}(${value})`);
}

export function evaluate(node: Expr, variables: VariableEnvironment = {}): number {
    switch (node.type) {
        case "Number":
            return finite(node.value, "numeric literal");
        case "Variable": {
            const builtIn = node.name === "pi" ? Math.PI : node.name === "e" ? Math.E : undefined;
            const value = Object.hasOwn(variables, node.name) ? variables[node.name] : builtIn;
            if (value === undefined) {
                throw new EvaluationError(`Variable '${node.name}' has no assigned value.`, "UNDEFINED_VARIABLE", node.name);
            }
            return finite(value, `variable '${node.name}'`);
        }
        case "Unary": {
            const value = evaluate(node.child, variables);
            return finite(node.operator === "u-" ? -value : value, `unary ${node.operator}`);
        }
        case "Function":
            return evaluateFunction(node.name, evaluate(node.argument, variables));
        case "Binary": {
            const left = evaluate(node.left, variables);
            const right = evaluate(node.right, variables);
            if (node.operator === "/" && right === 0) {
                throw new EvaluationError("Division by zero is undefined.", "DIVISION_BY_ZERO");
            }
            const result = node.operator === "+" ? left + right
                : node.operator === "-" ? left - right
                : node.operator === "*" ? left * right
                : node.operator === "/" ? left / right
                : left ** right;
            return finite(result, `${left} ${node.operator} ${right}`);
        }
    }
}
