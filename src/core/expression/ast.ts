export type UnaryOperator = "u+" | "u-";
export type BinaryOperator = "+" | "-" | "*" | "/" | "^";
export type Operator = UnaryOperator | BinaryOperator;
export type FunctionName = "sin" | "cos" | "tan" | "sqrt" | "ln" | "log" | "exp" | "abs";

export type NumberNode = { type: "Number"; value: number };
export type VariableNode = { type: "Variable"; name: string };
export type UnaryNode = { type: "Unary"; operator: UnaryOperator; child: Expr };
export type BinaryNode = { type: "Binary"; operator: BinaryOperator; left: Expr; right: Expr };
export type FunctionNode = { type: "Function"; name: FunctionName; argument: Expr };
export type Expr = NumberNode | VariableNode | UnaryNode | BinaryNode | FunctionNode;
