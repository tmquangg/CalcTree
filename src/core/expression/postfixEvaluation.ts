import type { BinaryOperator, FunctionName, UnaryOperator } from "./ast";
import type { VariableEnvironment } from "./evaluation";
import { EvaluationError } from "./evaluation";
import type { Token } from "../lexer/lexer";

const binaryOperators = new Set<BinaryOperator>(["+", "-", "*", "/", "^"]);
const unaryOperators = new Set<UnaryOperator>(["u+", "u-"]);
const functions = new Set<FunctionName>(["sin", "cos", "tan", "sqrt", "ln", "log", "exp", "abs"]);

export function postfixMaximumStackDepth(tokens: readonly Token[]): number {
    let depth = 0;
    let maximum = 0;
    for (const token of tokens) {
        if (token.type === "NUMBER" || token.type === "IDENTIFIER") depth++;
        else if (token.type === "FUNCTION" || (token.type === "OPERATOR" && unaryOperators.has(token.value as UnaryOperator))) {
            if (depth < 1) throw new EvaluationError("Postfix unary operation is missing an operand.", "INVALID_POSTFIX");
        } else if (token.type === "OPERATOR" && binaryOperators.has(token.value as BinaryOperator)) {
            if (depth < 2) throw new EvaluationError("Postfix binary operation is missing operands.", "INVALID_POSTFIX");
            depth--;
        } else throw new EvaluationError("Unexpected token in postfix input.", "INVALID_POSTFIX");
        maximum = Math.max(maximum, depth);
    }
    if (depth !== 1) throw new EvaluationError("Malformed postfix expression stack depth.", "INVALID_POSTFIX");
    return maximum;
}

function finite(value: number, label: string): number {
    if (!Number.isFinite(value)) throw new EvaluationError(`${label} produced a non-finite result.`, "NON_FINITE_RESULT");
    return value;
}

/** Independently evaluate postfix tokens using a numeric operand stack. */
export function evaluatePostfix(tokens: readonly Token[], variables: VariableEnvironment = {}): number {
    const stack: number[] = [];
    for (const token of tokens) {
        if (token.type === "NUMBER") {
            stack.push(finite(Number(token.value), "Numeric literal"));
        } else if (token.type === "IDENTIFIER") {
            const constant = token.value === "pi" ? Math.PI : token.value === "e" ? Math.E : undefined;
            const value = Object.hasOwn(variables, token.value) ? variables[token.value] : constant;
            if (value === undefined) throw new EvaluationError(`Variable '${token.value}' has no assigned value.`, "UNDEFINED_VARIABLE", token.value);
            stack.push(finite(value, `Variable '${token.value}'`));
        } else if (token.type === "FUNCTION") {
            if (!functions.has(token.value as FunctionName)) throw new EvaluationError(`Unknown postfix function '${token.value}'.`, "INVALID_POSTFIX");
            const argument = stack.pop();
            if (argument === undefined) throw new EvaluationError("Postfix function is missing an argument.", "INVALID_POSTFIX");
            const name = token.value as FunctionName;
            if ((name === "sqrt" && argument < 0) || ((name === "ln" || name === "log") && argument <= 0)) {
                throw new EvaluationError(`${name} is undefined for ${argument} in the real numbers.`, "INVALID_DOMAIN");
            }
            const value = name === "sin" ? Math.sin(argument)
                : name === "cos" ? Math.cos(argument)
                : name === "tan" ? Math.tan(argument)
                : name === "sqrt" ? Math.sqrt(argument)
                : name === "ln" ? Math.log(argument)
                : name === "log" ? Math.log10(argument)
                : name === "exp" ? Math.exp(argument)
                : Math.abs(argument);
            stack.push(finite(value, `${name} function`));
        } else if (token.type === "OPERATOR" && unaryOperators.has(token.value as UnaryOperator)) {
            const operand = stack.pop();
            if (operand === undefined) throw new EvaluationError("Postfix unary operator is missing an operand.", "INVALID_POSTFIX");
            stack.push(finite(token.value === "u-" ? -operand : operand, "Unary operator"));
        } else if (token.type === "OPERATOR" && binaryOperators.has(token.value as BinaryOperator)) {
            const right = stack.pop();
            const left = stack.pop();
            if (left === undefined || right === undefined) throw new EvaluationError("Postfix binary operator is missing an operand.", "INVALID_POSTFIX");
            if (token.value === "/" && right === 0) throw new EvaluationError("Division by zero is undefined.", "DIVISION_BY_ZERO");
            const value = token.value === "+" ? left + right
                : token.value === "-" ? left - right
                : token.value === "*" ? left * right
                : token.value === "/" ? left / right
                : left ** right;
            stack.push(finite(value, "Postfix operation"));
        } else {
            throw new EvaluationError(`Unexpected token '${token.value}' in postfix input.`, "INVALID_POSTFIX");
        }
    }
    if (stack.length !== 1) throw new EvaluationError(`Malformed postfix expression left ${stack.length} values on the stack.`, "INVALID_POSTFIX");
    return stack[0];
}
