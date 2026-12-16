import type { BinaryOperator, Expr, FunctionName } from "../expression/ast";
import type { Token } from "../lexer/lexer";
import { ExpressionSyntaxError } from "../lexer/lexer";

const functionNames = new Set<FunctionName>(["sin", "cos", "tan", "sqrt", "ln", "log", "exp", "abs"]);

/** Parse tokens using: sum := product (('+'|'-') product)*;
 * product := unary (('*'|'/') unary)*;
 * unary := ('+'|'-') unary | power;
 * power := primary ('^' unary)?;
 * primary := NUMBER | IDENTIFIER | FUNCTION '(' sum ')' | '(' sum ')'.
 */
export function parseRecursiveDescent(tokens: Token[]): Expr {
    let cursor = 0;
    const current = (): Token => tokens[cursor] ?? { type: "EOF", value: "", position: tokens.at(-1)?.position ?? 0 };
    const consume = (): Token => {
        const token = current();
        if (cursor < tokens.length) cursor++;
        return token;
    };
    const fail = (message: string, token = current()): never => { throw new ExpressionSyntaxError(message, token.position); };

    const parseSum = (): Expr => {
        let node = parseProduct();
        while (current().type === "OPERATOR" && (current().value === "+" || current().value === "-")) {
            const operator = consume().value as BinaryOperator;
            node = { type: "Binary", operator, left: node, right: parseProduct() };
        }
        return node;
    };
    const parseProduct = (): Expr => {
        let node = parseUnary();
        while (current().type === "OPERATOR" && (current().value === "*" || current().value === "/")) {
            const operator = consume().value as BinaryOperator;
            node = { type: "Binary", operator, left: node, right: parseUnary() };
        }
        return node;
    };
    const parseUnary = (): Expr => {
        if (current().type === "OPERATOR" && (current().value === "+" || current().value === "-")) {
            const operator = consume().value === "-" ? "u-" : "u+";
            return { type: "Unary", operator, child: parseUnary() };
        }
        return parsePower();
    };
    const parsePower = (): Expr => {
        const left = parsePrimary();
        if (current().type === "OPERATOR" && current().value === "^") {
            consume();
            return { type: "Binary", operator: "^", left, right: parseUnary() };
        }
        return left;
    };
    const parsePrimary = (): Expr => {
        const token = current();
        if (token.type === "NUMBER") {
            consume();
            const value = Number(token.value);
            if (!Number.isFinite(value)) fail("Invalid number", token);
            return { type: "Number", value };
        }
        if (token.type === "IDENTIFIER") {
            consume();
            if (current().type === "LEFT_PAREN") {
                if (!functionNames.has(token.value as FunctionName)) fail(`Unknown function '${token.value}'`, token);
                consume();
                if (current().type === "RIGHT_PAREN") fail("Function requires one argument", current());
                const argument = parseSum();
                if (current().type !== "RIGHT_PAREN") fail("Expected ')' after function argument");
                consume();
                return { type: "Function", name: token.value as FunctionName, argument };
            }
            return { type: "Variable", name: token.value };
        }
        if (token.type === "LEFT_PAREN") {
            consume();
            if (current().type === "RIGHT_PAREN") fail("Empty parentheses are not allowed", current());
            const expression = parseSum();
            if (current().type !== "RIGHT_PAREN") fail("Expected ')'", current());
            consume();
            return expression;
        }
        if (token.type === "EOF") fail("Expected an expression", token);
        return fail("Expected a number, variable, function, or '('", token);
    };

    if (current().type === "EOF") fail("Expression is empty");
    const expression = parseSum();
    if (current().type !== "EOF") fail("Unexpected trailing token", current());
    return expression;
}
