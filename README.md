# CalcTree

<div align="center">

# 🌳 CalcTree

### Explore mathematical expressions through interactive expression trees.

A visual mathematics tool that transforms arithmetic expressions into structured trees — making parsing, evaluation, differentiation, and simplification easier to understand.

**React 19 · TypeScript · Vite · MathJS · Lean 4**

[Features](#-features) · [Quick Start](#-quick-start) · [Architecture](#-architecture) · [Testing](#-testing) · [Limitations](#-known-limitations)

</div>

---

## 📌 About the Project

CalcTree is an interactive expression-tree explorer designed to help users understand how mathematical expressions are parsed and processed.

Instead of treating an expression as a single string, CalcTree converts it into an **Abstract Syntax Tree (AST)** and uses that structure to perform mathematical operations.

The project combines parsing algorithms, tree traversal, numerical computation, symbolic differentiation, simplification, and visualization in one interface.

---

## ✨ Features

| Feature | Description |
|---|---|
| **Expression Parsing** | Supports Shunting-yard and Recursive Descent parsing. |
| **Expression Tree** | Converts mathematical expressions into an Abstract Syntax Tree. |
| **Notation Conversion** | Displays Infix, Prefix, and Postfix expressions. |
| **Tree Traversal** | Supports Preorder, Inorder, and Postorder traversal. |
| **Numerical Evaluation** | Evaluates expressions with variables and built-in constants. |
| **Symbolic Differentiation** | Calculates derivatives symbolically. |
| **Expression Simplification** | Simplifies supported mathematical expressions. |
| **Graphing** | Plots mathematical functions using sampled values. |
| **History & Variables** | Preserves expression history and variables using local storage. |

### Supported operators and functions

- **Operators:** `+`, `-`, `*`, `/`, `^`
- **Unary operators:** `+`, `-`
- **Functions:** `sin`, `cos`, `tan`, `sqrt`, `ln`, `log`, `exp`, `abs`
- **Constants:** `pi`, `e`
- **Additional syntax:** parentheses and identifiers

Trigonometric functions use radians. `ln` represents the natural logarithm, while `log` represents the base-10 logarithm.

---

## 🖥️ Interface Preview

> Add screenshots of your actual CalcTree interface in this section.

<div align="center">

| Expression Tree | Mathematical Operations |
|:---:|:---:|
| ![Expression Tree](docs/images/expression-tree.png) | ![Operations](docs/images/operations.png) |
| *Visual representation of an expression* | *Evaluation and symbolic operations* |

| Function Graph | Expression History |
|:---:|:---:|
| ![Graph](docs/images/graph.png) | ![History](docs/images/history.png) |
| *Plotting mathematical functions* | *Managing previous expressions* |

</div>

---

## 🚀 Quick Start

### Requirements

- Node.js 24 LTS (Node 22.12+ is supported by the Vite toolchain).
- npm.
- Lean 4.37.0 only if you want to compile the formal proof locally.

### Installation

Clone the repository:

```bash
git clone https://github.com/tmquangg/CalcTree.git
cd CalcTree
```

Install dependencies:

```bash
npm ci
```

Start the development server:

```bash
npm run dev
```

Open the local URL printed in your terminal to use CalcTree.

---

## 🧠 How It Works

CalcTree processes mathematical expressions through several stages:

```text
Mathematical Expression
          |
          v
       Lexer
          |
          v
       Parser
   /            \
Shunting-yard  Recursive Descent
   \            /
          |
          v
    Expression Tree
          |
          v
   Tree Algorithms
          |
    +-----+------+----------+
    |     |      |          |
 Evaluate  Convert  Differentiate  Simplify
    |     |      |          |
    +-----+------+----------+
          |
          v
      Visualization
```

### Core components

**1. Lexer**

Reads the input expression and identifies tokens such as numbers, operators, identifiers, and functions.

**2. Parser**

Builds an expression tree using two parsing approaches:

- Shunting-yard
- Recursive Descent

**3. Expression Tree**

Stores the mathematical structure in an Abstract Syntax Tree, allowing operations to work on the expression's structure rather than directly manipulating its text.

**4. Tree Algorithms**

Performs traversal, notation conversion, numerical evaluation, differentiation, and simplification.

**5. User Interface**

Provides an interactive environment for entering expressions and viewing the results.

---

## 🧪 Testing & Verification

CalcTree includes several verification methods to check the correctness and reliability of its core algorithms.

### Run the test suite

```bash
npm test
npm run test:coverage
npm run test:property
npm run test:mutation
npm run lint
npm run build
```

### Additional verification

```bash
npm run benchmark
npm run benchmark:profile
lean lean/CalcTreeProof.lean
```

### Verification methods

| Method | Purpose |
|---|---|
| Unit Testing | Checks core algorithms and expected results. |
| Property Testing | Tests generated expressions using fixed fast-check seeds. |
| Reference Comparison | Compares numerical results against MathJS. |
| Mutation Testing | Evaluates whether tests detect injected code changes. |
| Benchmarking | Measures execution time under controlled local conditions. |
| Formal Verification | Checks a limited postfix-evaluation model using Lean 4. |

### Reproducible datasets

- **Numerical reference dataset:** 600 unique expressions.
- **Dataset seed:** `0x6ca1c0de`.
- **Finite-difference experiment:** 200 samples.
- **Finite-difference seed:** `0xdecafbad`.

Regenerate the numerical reference dataset:

```bash
node tests/generate-600-expressions.cjs
```

---

## 🗂️ Project Structure

```text
CalcTree/
├── src/
│   ├── core/
│   │   ├── lexer/
│   │   ├── parser/
│   │   └── expression/
│   ├── components/
│   └── App.tsx
│
├── tests/
│   └── core.test.cjs
│
├── benchmarks/
│   └── core.bench.cjs
│
├── lean/
│   └── CalcTreeProof.lean
│
├── .github/
│   └── workflows/
│       └── ci.yml
│
└── package.json
```

| Directory | Responsibility |
|---|---|
| `src/core/lexer` | Lexical analysis. |
| `src/core/parser` | Expression parsing algorithms. |
| `src/core/expression` | AST operations and persistence helpers. |
| `src/components` | React interface components. |
| `tests` | Core tests and generated test cases. |
| `benchmarks` | Reproducible performance experiments. |
| `lean` | Formal postfix-evaluation model. |

---

## ⚠️ Known Limitations

- The Lean theorem covers a natural-number literal/addition postfix model, not the complete TypeScript implementation.
- Playwright E2E testing is not part of CI. The local workflow skips when Chromium is unavailable.
- Simplification conservatively preserves symbolic `0*x` and `1^x` in some cases to avoid hiding errors from unresolved or invalid subexpressions.
- Differentiation has domain restrictions for general powers and `abs`.
- Graphing uses finite uniform samples, so narrow features may be missed.
- Benchmark results represent local microbenchmark observations, not guaranteed application-level speedups or cross-machine performance.

---

## 🛠️ Technology Stack

| Technology | Role |
|---|---|
| React 19 | User interface |
| TypeScript | Application logic and type safety |
| Vite | Development server and build tooling |
| MathJS | Numerical reference calculations |
| Node.js | Test execution and development environment |
| fast-check | Property-based testing |
| c8 | Code coverage |
| Stryker | Mutation testing |
| Lean 4 | Formal verification model |

---

## 👥 Contributors

| Member | Main Contribution |
|---|---|
| Member 1 | [Quang - Project coordination, core system integration, and overall implementation.] |
| Member 2 | [Hung - Expression parsing, notation conversion, and expression-tree construction.] |
| Member 3 | [Dung - Mathematical operations, including evaluation, symbolic differentiation, and simplification.] |
| Member 4 | [Tuan Anh - User interface, visualization, testing, and project documentation.] |

---

<div align="center">

**CalcTree — Making mathematical expressions easier to explore.**

Built as an academic project.

</div>
