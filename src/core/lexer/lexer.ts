export type TokenType =
    | "NUMBER"
    | "IDENTIFIER"
    | "FUNCTION"
    | "OPERATOR"
    | "LEFT_PAREN"
    | "RIGHT_PAREN"
    | "COMMA"
    | "EOF";

export type Token = {
    type: TokenType;
    value: string;
    position: number;
};

export class ExpressionSyntaxError extends Error {
    public readonly position: number;
    constructor(message: string, position: number) {
        super(`${message} at position ${position}`);
        this.name = "ExpressionSyntaxError";
        this.position = position;
    }
}

export function tokenize(input: string): Token[] {
    const tokens: Token[] = [];

    let i = 0;

    while (i < input.length) {
        const char = input[i];

        // 1. Bỏ qua khoảng trắng
        if (/\s/.test(char)) {
            i++;
            continue;
        }

        // 2. Đọc số
        if (/[0-9.]/.test(char)) {
            const start = i;
            while (i < input.length && /[0-9.]/.test(input[i])) i++;

            const value = input.slice(start, i);

            if ((value.match(/\./g) ?? []).length > 1 || value === ".") {
                throw new ExpressionSyntaxError("Invalid number", start);
            }

            tokens.push({
                type: "NUMBER",
                value,
                position: start
            });

            continue;
        }

        // 3. Đọc tên biến hoặc tên hàm
        if (/[a-zA-Z_]/.test(char)) {
            const start = i;

            while (
                i < input.length &&
                /[a-zA-Z0-9_]/.test(input[i])
            ) {
                i++;
            }

            tokens.push({
                type: "IDENTIFIER",
                value: input.slice(start, i),
                position: start
            });

            continue;
        }

        // 4. Đọc toán tử
        if ("+-*/^".includes(char)) {
            tokens.push({
                type: "OPERATOR",
                value: char,
                position: i
            });

            i++;
            continue;
        }

        // 5. Dấu ngoặc mở
        if (char === "(") {
            tokens.push({
                type: "LEFT_PAREN",
                value: char,
                position: i
            });

            i++;
            continue;
        }

        // 6. Dấu ngoặc đóng
        if (char === ")") {
            tokens.push({
                type: "RIGHT_PAREN",
                value: char,
                position: i
            });

            i++;
            continue;
        }

        // 7. Dấu phẩy
        if (char === ",") {
            tokens.push({
                type: "COMMA",
                value: char,
                position: i
            });

            i++;
            continue;
        }

        // 8. Ký tự không hợp lệ
        throw new ExpressionSyntaxError(`Unexpected character '${char}'`, i);
    }

    // Token kết thúc
    tokens.push({
        type: "EOF",
        value: "",
        position: input.length
    });

    return tokens;
}
