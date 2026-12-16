import type { Token } from "../lexer/lexer";
import { ExpressionSyntaxError } from "../lexer/lexer";
import type { BinaryOperator, Expr, FunctionName, Operator, UnaryOperator } from "../expression/ast";

const FUNCTIONS = new Set<FunctionName>(["sin", "cos", "tan", "sqrt", "ln", "log", "exp", "abs"]);
const binaryOps = new Set<BinaryOperator>(["+", "-", "*", "/", "^"]);
const unaryOps = new Set<UnaryOperator>(["u+", "u-"]);
type StackEntry = { token: Token; kind: "operator" | "left" | "function" };
const fail = (message: string, position: number): never => { throw new ExpressionSyntaxError(message, position); };
const precedence = (op: Operator): number => op === "+" || op === "-" ? 1 : op === "*" || op === "/" ? 2 : op === "u+" || op === "u-" ? 3 : op === "^" ? 4 : 0;
const rightAssociative = (op: Operator): boolean => op === "^" || op === "u+" || op === "u-";

export function toPostfix(tokens: Token[]): Token[] {
    const output: Token[] = [];
    const stack: StackEntry[] = [];
    const parens: { position: number; functionCall: boolean }[] = [];
    let expectingOperand = true;
    let previous: Token | undefined;
    const popOperators = (incoming: Operator) => {
        while (stack.at(-1)?.kind === "operator") {
            const last = stack.at(-1);
            if (!last || last.kind !== "operator") break;
            const top = last.token.value as Operator;
            if (rightAssociative(incoming) ? precedence(incoming) >= precedence(top) : precedence(incoming) > precedence(top)) break;
            const popped = stack.pop();
            if (popped) output.push(popped.token);
        }
    };

    for (let i = 0; i < tokens.length; i++) {
        const t = tokens[i];
        if (t.type === "EOF") break;
        if (t.type === "NUMBER" || t.type === "IDENTIFIER") {
            if (!expectingOperand) fail("Missing operator", t.position);
            const isCall = t.type === "IDENTIFIER" && tokens[i + 1]?.type === "LEFT_PAREN";
            if (isCall) {
                if (!FUNCTIONS.has(t.value as FunctionName)) fail(`Unknown function '${t.value}'`, t.position);
                stack.push({ token: { ...t, type: "FUNCTION" }, kind: "function" });
                previous = t;
                continue;
            }
            if (t.type === "NUMBER" && !Number.isFinite(Number(t.value))) fail("Invalid number", t.position);
            output.push(t); expectingOperand = false;
            previous = t; continue;
        }
        if (t.type === "LEFT_PAREN") {
            if (!expectingOperand && previous?.type !== "FUNCTION") fail("Missing operator before '('", t.position);
            const call = previous?.type === "IDENTIFIER" && tokens[i - 1]?.type === "IDENTIFIER" && FUNCTIONS.has(tokens[i - 1].value as FunctionName);
            stack.push({ token: t, kind: "left" }); parens.push({ position: t.position, functionCall: !!call });
            expectingOperand = true; previous = t; continue;
        }
        if (t.type === "RIGHT_PAREN") {
            const p = parens.pop() ?? fail("Unmatched ')'", t.position);
            if (expectingOperand) fail(p.functionCall ? "Function requires one argument" : "Missing operand before ')'", t.position);
            let foundLeftParen = false;
            while (stack.length) {
                const entry = stack.pop();
                if (!entry) break;
                if (entry.kind === "left") { foundLeftParen = true; break; }
                output.push(entry.token);
            }
            if (!foundLeftParen) fail("Unmatched ')'", t.position);
            if (p.functionCall) {
                const functionEntry = stack.at(-1);
                if (functionEntry?.kind === "function") {
                    stack.pop(); output.push(functionEntry.token);
                }
            }
            expectingOperand = false; previous = t; continue;
        }
        if (t.type === "COMMA") fail("Function calls accept exactly one argument", t.position);
        if (t.type === "OPERATOR") {
            let op: Operator;
            if (expectingOperand) {
                if (t.value !== "+" && t.value !== "-") fail("Missing operand", t.position);
                op = t.value === "+" ? "u+" : "u-";
                // Keep unary operators on the stack until a following binary
                // operator or closing delimiter determines their scope.
                stack.push({ token: { ...t, value: op }, kind: "operator" });
            } else {
                if (!binaryOps.has(t.value as BinaryOperator)) fail("Unknown operator", t.position);
                op = t.value as BinaryOperator; popOperators(op); stack.push({ token: t, kind: "operator" }); expectingOperand = true;
            }
            previous = t; continue;
        }
        fail("Unexpected token", t.position);
    }
    const eof = tokens.at(-1)?.position ?? 0;
    if (expectingOperand) fail("Expression is incomplete", previous?.position ?? eof);
    const unclosed = parens.at(-1);
    if (unclosed) fail("Unmatched '('", unclosed.position);
    while (stack.length) {
        const entry = stack.pop();
        if (!entry) break;
        if (entry.kind !== "operator") fail("Unmatched '('", entry.token.position);
        output.push(entry.token);
    }
    return output;
}

export function buildExpressionTree(tokens: Token[]): Expr {
    const stack: Expr[] = [];
    for (const t of tokens) {
        if (t.type === "NUMBER") stack.push({ type: "Number", value: Number(t.value) });
        else if (t.type === "IDENTIFIER") stack.push({ type: "Variable", name: t.value });
        else if (t.type === "FUNCTION") {
            if (!FUNCTIONS.has(t.value as FunctionName) || !stack.length) fail("Invalid function argument", t.position);
            const argument = stack.pop();
            if (argument === undefined) return fail("Invalid function argument", t.position);
            stack.push({ type: "Function", name: t.value as FunctionName, argument });
        } else if (t.type === "OPERATOR" && unaryOps.has(t.value as UnaryOperator)) {
            if (!stack.length) fail("Unary operator is missing its operand", t.position);
            const child = stack.pop();
            if (child === undefined) return fail("Unary operator is missing its operand", t.position);
            stack.push({ type: "Unary", operator: t.value as UnaryOperator, child });
        } else if (t.type === "OPERATOR" && binaryOps.has(t.value as BinaryOperator)) {
            if (stack.length < 2) fail("Binary operator is missing an operand", t.position);
            const right = stack.pop(), left = stack.pop();
            if (right === undefined || left === undefined) return fail("Binary operator is missing an operand", t.position);
            stack.push({ type: "Binary", operator: t.value as BinaryOperator, left, right });
        } else fail("Unexpected token in postfix expression", t.position);
    }
    if (stack.length !== 1) fail("Invalid postfix expression", tokens.at(-1)?.position ?? 0);
    return stack[0];
}
