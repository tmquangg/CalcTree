const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const ts = require('typescript');
const math = require(path.join(path.resolve(__dirname, '..'), 'node_modules/mathjs'));

const root = path.resolve(__dirname, '..');
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'calctree-core-'));
const modules = ['src/core/lexer/lexer.ts', 'src/core/expression/ast.ts', 'src/core/parser/shuntingYard.ts', 'src/core/parser/recursiveDescent.ts', 'src/core/expression/traversal.ts', 'src/core/expression/notation.ts', 'src/core/expression/evaluation.ts', 'src/core/expression/postfixEvaluation.ts', 'src/core/expression/differentiation.ts', 'src/core/expression/simplification.ts', 'src/core/expression/graphing.ts', 'src/core/expression/persistence.ts', 'src/components/treeLayout.ts'];
fs.writeFileSync(path.join(temp, 'package.json'), '{"type":"commonjs"}');
for (const relative of modules) {
  const output = path.join(temp, relative.replace(/\.ts$/, '.js'));
  fs.mkdirSync(path.dirname(output), { recursive: true });
  const source = fs.readFileSync(path.join(root, relative), 'utf8');
  const javascript = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  fs.writeFileSync(output, javascript);
}
const { tokenize, ExpressionSyntaxError } = require(path.join(temp, 'src/core/lexer/lexer.js'));
const { toPostfix, buildExpressionTree } = require(path.join(temp, 'src/core/parser/shuntingYard.js'));
const { parseRecursiveDescent } = require(path.join(temp, 'src/core/parser/recursiveDescent.js'));
const { evaluatePostfix, postfixMaximumStackDepth } = require(path.join(temp, 'src/core/expression/postfixEvaluation.js'));
const traversal = require(path.join(temp, 'src/core/expression/traversal.js'));
const notation = require(path.join(temp, 'src/core/expression/notation.js'));
const { evaluate, EvaluationError } = require(path.join(temp, 'src/core/expression/evaluation.js'));
const { differentiate } = require(path.join(temp, 'src/core/expression/differentiation.js'));
const { simplify, expressionSize } = require(path.join(temp, 'src/core/expression/simplification.js'));
const { sampleGraph } = require(path.join(temp, 'src/core/expression/graphing.js'));
const persistence = require(path.join(temp, 'src/core/expression/persistence.js'));
const { layoutExpressionTree, TREE_NODE_HEIGHT, TREE_NODE_WIDTH } = require(path.join(temp, 'src/components/treeLayout.js'));
const parse = (input) => buildExpressionTree(toPostfix(tokenize(input)));
const n = (value) => ({ type: 'Number', value });
const v = (name) => ({ type: 'Variable', name });
const u = (child, operator = 'u-') => ({ type: 'Unary', operator, child });
const b = (operator, left, right) => ({ type: 'Binary', operator, left, right });
const f = (name, argument) => ({ type: 'Function', name, argument });

test('lexer emits positioned tokens and rejects malformed numbers', () => {
  assert.deepEqual(tokenize(' 12.5 + x'), [
    { type: 'NUMBER', value: '12.5', position: 1 },
    { type: 'OPERATOR', value: '+', position: 6 },
    { type: 'IDENTIFIER', value: 'x', position: 8 },
    { type: 'EOF', value: '', position: 9 },
  ]);
  assert.throws(() => tokenize('1..2'), (error) => error instanceof ExpressionSyntaxError && error.position === 0);
});

test('unary precedence and exponent associativity produce the expected ASTs', () => {
  assert.deepEqual(parse('-2^2'), u(b('^', n(2), n(2))));
  assert.deepEqual(parse('(-2)^2'), b('^', u(n(2)), n(2)));
  assert.deepEqual(parse('2^3^2'), b('^', n(2), b('^', n(3), n(2))));
  assert.deepEqual(parse('2^-3'), b('^', n(2), u(n(3))));
  assert.deepEqual(parse('--2'), u(u(n(2))));
  assert.deepEqual(parse('-(2+3)^2'), u(b('^', b('+', n(2), n(3)), n(2))));
});

test('functions, nesting, and parentheses produce the expected ASTs', () => {
  assert.deepEqual(parse('sin(x)'), f('sin', v('x')));
  assert.deepEqual(parse('sin(x+1)'), f('sin', b('+', v('x'), n(1))));
  assert.deepEqual(parse('cos(sin(x))'), f('cos', f('sin', v('x'))));
  assert.deepEqual(parse('((x+1)*(2+(3)))'), b('*', b('+', v('x'), n(1)), b('+', n(2), n(3))));
});

test('malformed expressions fail with a source position', () => {
  for (const input of ['2(3)', '2+', '*2', '(2+3', '2+3)', '()', 'sin()', 'sin(,x)', 'unknown(x)', '2 3']) {
    assert.throws(() => parse(input), (error) => error instanceof ExpressionSyntaxError && Number.isInteger(error.position), input);
  }
});

test('AST traversal returns expected preorder, inorder, and postorder', () => {
  const tree = b('*', b('+', n(3), n(5)), n(2));
  assert.deepEqual(traversal.preorder(tree), ['*', '+', '3', '5', '2']);
  assert.equal(traversal.inorder(tree), '((3 + 5) * 2)');
  assert.deepEqual(traversal.postorder(tree), ['3', '5', '+', '2', '*']);
});

test('expression tree layout spaces AST nodes and edges without collisions', () => {
  const sources = [
    '(3 + 5) * 2',
    'a + b * c ^ d',
    '((a + b) * (c + d)) ^ 2',
    '-x^2',
    'sin(a + b*c)^2 + cos(d/e) * (sqrt(f) + g^h)',
  ];
  const astChildren = node => node.type === 'Binary' ? [node.left, node.right]
    : node.type === 'Unary' ? [node.child]
      : node.type === 'Function' ? [node.argument] : [];
  const intersects = (first, second) => Math.abs(first.x - second.x) < TREE_NODE_WIDTH
    && Math.abs(first.y - second.y) < TREE_NODE_HEIGHT;
  const pointInsideNode = (point, node) => Math.abs(point.x - node.x) < TREE_NODE_WIDTH / 2 - 0.5
    && Math.abs(point.y - node.y) < TREE_NODE_HEIGHT / 2 - 0.5;
  const pointOnEdge = (edge, t) => {
    const start = { x: edge.parent.x, y: edge.parent.y + TREE_NODE_HEIGHT / 2 };
    const end = { x: edge.child.x, y: edge.child.y - TREE_NODE_HEIGHT / 2 };
    const controlY = (start.y + end.y) / 2;
    const inverse = 1 - t;
    return {
      x: inverse ** 3 * start.x + 3 * inverse ** 2 * t * edge.parent.x + 3 * inverse * t ** 2 * edge.child.x + t ** 3 * end.x,
      y: inverse ** 3 * start.y + 3 * inverse ** 2 * t * controlY + 3 * inverse * t ** 2 * controlY + t ** 3 * end.y,
    };
  };
  const strictlyCrosses = (a, b, c, d) => {
    const orient = (p, q, r) => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
    const first = orient(a, b, c), second = orient(a, b, d);
    const third = orient(c, d, a), fourth = orient(c, d, b);
    return first * second < -1e-6 && third * fourth < -1e-6;
  };
  const edgeSegments = edge => Array.from({ length: 24 }, (_, index) => pointOnEdge(edge, index / 24))
    .slice(0, 24)
    .map((point, index, points) => [point, pointOnEdge(edge, (index + 1) / 24)]);

  for (const source of sources) {
    const expression = parse(source);
    const layout = layoutExpressionTree(expression);
    const positionedByExpression = new Map(layout.nodes.map(item => [item.expression, item]));
    assert.equal(layout.nodes.length, expressionSize(expression), `${source}: all AST nodes are positioned`);
    assert.equal(layout.edges.length, layout.nodes.length - 1, `${source}: one edge per parent-child relation`);
    assert.ok(layout.width >= 160 && layout.height >= TREE_NODE_HEIGHT);

    for (let left = 0; left < layout.nodes.length; left++) {
      for (let right = left + 1; right < layout.nodes.length; right++) {
        assert.equal(intersects(layout.nodes[left], layout.nodes[right]), false, `${source}: nodes overlap`);
      }
    }

    for (const edge of layout.edges) {
      assert.ok(astChildren(edge.parent.expression).includes(edge.child.expression), `${source}: edge follows AST parent-child relation`);
      assert.equal(edge.child.depth, edge.parent.depth + 1);
      assert.ok(edge.child.y > edge.parent.y);
      for (let sample = 1; sample < 20; sample++) {
        const point = pointOnEdge(edge, sample / 20);
        for (const candidate of layout.nodes) {
          if (candidate !== edge.parent && candidate !== edge.child) {
            assert.equal(pointInsideNode(point, candidate), false, `${source}: edge crosses an unrelated node`);
          }
        }
      }
      for (const positioned of layout.nodes) {
        assert.ok(positioned.x >= TREE_NODE_WIDTH / 2 && positioned.x <= layout.width - TREE_NODE_WIDTH / 2, `${source}: node stays inside horizontal canvas`);
        assert.ok(positioned.y >= TREE_NODE_HEIGHT / 2 && positioned.y <= layout.height - TREE_NODE_HEIGHT / 2, `${source}: node stays inside vertical canvas`);
      }
    }

    for (let left = 0; left < layout.edges.length; left++) {
      for (let right = left + 1; right < layout.edges.length; right++) {
        const firstEdge = layout.edges[left], secondEdge = layout.edges[right];
        const incident = firstEdge.parent === secondEdge.parent || firstEdge.parent === secondEdge.child
          || firstEdge.child === secondEdge.parent || firstEdge.child === secondEdge.child;
        if (incident) continue;
        for (const [a, b] of edgeSegments(firstEdge)) {
          for (const [c, d] of edgeSegments(secondEdge)) {
            assert.equal(strictlyCrosses(a, b, c, d), false, `${source}: unrelated edges cross`);
          }
        }
      }
    }

    for (const positioned of layout.nodes) {
      const children = astChildren(positioned.expression);
      if (children.length === 1) assert.equal(positioned.x, positionedByExpression.get(children[0]).x);
      if (children.length === 2) {
        const childCenter = (positionedByExpression.get(children[0]).x + positionedByExpression.get(children[1]).x) / 2;
        assert.equal(positioned.x, childCenter, `${source}: binary parent is centered over children`);
      }
    }
  }

  const large = layoutExpressionTree(parse(sources[4]));
  assert.ok(large.width > 320, 'wide expressions retain their natural canvas width for horizontal scrolling');
});

test('requested tree shapes retain their preorder, inorder, and postorder sequences', () => {
  const cases = [
    ['(3 + 5) * 2', ['*', '+', '3', '5', '2'], ['3', '+', '5', '*', '2'], ['3', '5', '+', '2', '*']],
    ['a + b * c ^ d', ['+', 'a', '*', 'b', '^', 'c', 'd'], ['a', '+', 'b', '*', 'c', '^', 'd'], ['a', 'b', 'c', 'd', '^', '*', '+']],
    ['((a + b) * (c + d)) ^ 2', ['^', '*', '+', 'a', 'b', '+', 'c', 'd', '2'], ['a', '+', 'b', '*', 'c', '+', 'd', '^', '2'], ['a', 'b', '+', 'c', 'd', '+', '*', '2', '^']],
    ['-x^2', ['u-', '^', 'x', '2'], ['x', '^', '2', 'u-'], ['x', '2', '^', 'u-']],
    ['sin(a + b*c)^2 + cos(d/e) * (sqrt(f) + g^h)', ['+', '^', 'sin', '+', 'a', '*', 'b', 'c', '2', '*', 'cos', '/', 'd', 'e', '+', 'sqrt', 'f', '^', 'g', 'h'], ['a', '+', 'b', '*', 'c', 'sin', '^', '2', '+', 'd', '/', 'e', 'cos', '*', 'f', 'sqrt', '+', 'g', '^', 'h'], ['a', 'b', 'c', '*', '+', 'sin', '2', '^', 'd', 'e', '/', 'cos', 'f', 'sqrt', 'g', 'h', '^', '+', '*', '+']],
  ];
  const label = node => node.type === 'Unary' ? node.operator
    : node.type === 'Function' ? node.name
      : node.type === 'Binary' ? node.operator
        : node.type === 'Variable' ? node.name : String(node.value);
  for (const [source, preorder, inorder, postorder] of cases) {
    const ast = parse(source);
    assert.deepEqual(traversal.traversalNodes(ast, 'preorder').map(label), preorder, `${source}: preorder`);
    assert.deepEqual(traversal.traversalNodes(ast, 'inorder').map(label), inorder, `${source}: inorder`);
    assert.deepEqual(traversal.traversalNodes(ast, 'postorder').map(label), postorder, `${source}: postorder`);
  }
});

test('notation serializers handle every node type and unary signs exactly', () => {
  assert.deepEqual(
    [notation.toPrefix(n(4)), notation.toInfix(n(4)), notation.toPostfix(n(4))],
    ['4', '4', '4'],
  );
  assert.deepEqual(
    [notation.toPrefix(v('x')), notation.toInfix(v('x')), notation.toPostfix(v('x'))],
    ['x', 'x', 'x'],
  );
  assert.deepEqual(
    [notation.toPrefix(u(v('x'), 'u+')), notation.toInfix(u(v('x'), 'u+')), notation.toPostfix(u(v('x'), 'u+'))],
    ['u+ x', '+x', 'x u+'],
  );
  assert.deepEqual(
    [notation.toPrefix(u(v('x'))), notation.toInfix(u(v('x'))), notation.toPostfix(u(v('x')))],
    ['u- x', '-x', 'x u-'],
  );
  const call = f('sin', b('+', v('x'), n(1)));
  assert.deepEqual(
    [notation.toPrefix(call), notation.toInfix(call), notation.toPostfix(call)],
    ['sin + x 1', 'sin(x + 1)', 'x 1 + sin'],
  );
});

test('infix notation preserves grouping and exponentiation associativity', () => {
  assert.equal(notation.toInfix(b('^', n(2), b('^', n(3), n(2)))), '2 ^ 3 ^ 2');
  assert.equal(notation.toInfix(b('^', b('^', n(2), n(3)), n(2))), '(2 ^ 3) ^ 2');
  assert.equal(notation.toInfix(b('-', v('a'), b('-', v('b'), v('c')))), 'a - (b - c)');
  assert.equal(notation.toInfix(b('/', v('a'), b('*', v('b'), v('c')))), 'a / (b * c)');
  assert.equal(notation.toInfix(b('^', u(n(2)), n(2))), '(-2) ^ 2');
  assert.equal(notation.toInfix(u(b('^', n(2), n(2)))), '-(2 ^ 2)');
});

test('evaluator handles AST node types and every operator', () => {
  const close = (actual, expected, tolerance = 1e-12) => assert.ok(Math.abs(actual - expected) <= tolerance * Math.max(1, Math.abs(expected)), `${actual} differs from ${expected}`);
  assert.equal(evaluate(n(7)), 7);
  assert.equal(evaluate(v('x'), { x: 2.5 }), 2.5);
  assert.equal(evaluate(u(n(3), 'u+')), 3);
  assert.equal(evaluate(u(n(3))), -3);
  assert.equal(evaluate(b('+', n(2), n(3))), 5);
  assert.equal(evaluate(b('-', n(5), n(3))), 2);
  assert.equal(evaluate(b('*', n(2), n(3))), 6);
  assert.equal(evaluate(b('/', n(6), n(3))), 2);
  assert.equal(evaluate(b('^', n(2), n(3))), 8);
  assert.equal(evaluate(b('+', b('*', v('x'), v('y')), n(1)), { x: 2, y: 3 }), 7);
  close(evaluate(b('/', n(1), n(3))), 1 / 3, 0);
});

test('evaluator supports functions, constants, nesting, and assignments', () => {
  const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-12, `${actual} differs from ${expected}`);
  assert.equal(evaluate(f('sin', n(0))), 0);
  assert.equal(evaluate(f('cos', n(0))), 1);
  close(evaluate(f('tan', n(0))), 0);
  assert.equal(evaluate(f('sqrt', n(9))), 3);
  assert.equal(evaluate(f('ln', n(Math.E))), 1);
  assert.equal(evaluate(f('log', n(100))), 2);
  assert.equal(evaluate(f('exp', n(0))), 1);
  assert.equal(evaluate(f('abs', n(-4))), 4);
  assert.equal(evaluate(f('sin', b('+', v('x'), n(1))), { x: 0 }), Math.sin(1));
  assert.equal(evaluate(b('+', v('x'), v('y')), { x: 2, y: 3 }), 5);
  assert.equal(evaluate(v('pi')), Math.PI);
  assert.equal(evaluate(v('e')), Math.E);
  assert.equal(evaluate(v('pi'), { pi: 3 }), 3);
  assert.equal(evaluate(v('e'), { e: 2 }), 2);
  close(evaluate(f('cos', f('sin', n(0)))), 1);
});

test('evaluator returns typed errors for invalid and non-finite calculations', () => {
  const code = (expression, assignments, expected) => assert.throws(() => evaluate(expression, assignments), (error) => error instanceof EvaluationError && error.code === expected);
  code(v('missing'), {}, 'UNDEFINED_VARIABLE');
  code(b('/', n(1), n(0)), {}, 'DIVISION_BY_ZERO');
  code(f('sqrt', n(-1)), {}, 'INVALID_DOMAIN');
  code(f('ln', n(0)), {}, 'INVALID_DOMAIN');
  code(f('log', n(-2)), {}, 'INVALID_DOMAIN');
  code(f('exp', n(1000)), {}, 'NON_FINITE_RESULT');
  code(b('^', n(-1), n(0.5)), {}, 'NON_FINITE_RESULT');
  code(v('x'), { x: Infinity }, 'NON_FINITE_RESULT');
});

test('symbolic differentiation supports basic rules and selected variables', () => {
  assert.deepEqual(differentiate(n(5)), n(0));
  assert.deepEqual(differentiate(v('x')), n(1));
  assert.deepEqual(differentiate(v('y')), n(0));
  assert.deepEqual(differentiate(v('pi')), n(0));
  assert.deepEqual(differentiate(b('+', v('x'), n(2))), b('+', n(1), n(0)));
  assert.deepEqual(differentiate(b('*', v('x'), v('x'))), b('+', b('*', n(1), v('x')), b('*', v('x'), n(1))));
  assert.deepEqual(differentiate(b('/', v('x'), n(2))), b('/', b('-', b('*', n(1), n(2)), b('*', v('x'), n(0))), b('^', n(2), n(2))));
  assert.deepEqual(differentiate(b('^', v('x'), n(3))), b('*', b('*', n(3), b('^', v('x'), n(2))), n(1)));
  assert.deepEqual(differentiate(b('^', v('x'), n(0))), n(0));
});

test('symbolic differentiation supports functions and repeated orders', () => {
  assert.deepEqual(differentiate(f('sin', v('x'))), b('*', f('cos', v('x')), n(1)));
  assert.deepEqual(differentiate(f('cos', v('x'))), b('*', u(f('sin', v('x')), 'u-'), n(1)));
  assert.deepEqual(differentiate(f('tan', v('x'))), b('*', b('/', n(1), b('^', f('cos', v('x')), n(2))), n(1)));
  assert.deepEqual(differentiate(f('sqrt', v('x'))), b('*', b('/', n(1), b('*', n(2), f('sqrt', v('x')))), n(1)));
  assert.deepEqual(differentiate(f('ln', v('x'))), b('*', b('/', n(1), v('x')), n(1)));
  assert.deepEqual(differentiate(f('log', v('x'))), b('*', b('/', n(1), b('*', v('x'), n(Math.LN10))), n(1)));
  assert.deepEqual(differentiate(f('exp', v('x'))), b('*', f('exp', v('x')), n(1)));
  assert.deepEqual(differentiate(f('abs', v('x'))), b('*', b('/', v('x'), f('abs', v('x'))), n(1)));
  assert.deepEqual(differentiate(v('x'), 'x', 0), v('x'));
  assert.deepEqual(differentiate(v('x'), 'x', 2), n(0));
  assert.throws(() => differentiate(v('x'), 'x', -1), RangeError);
});

test('symbolic derivatives agree with numerical finite differences on valid samples', () => {
  const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < 2e-5, `${actual} differs from ${expected}`);
  const cases = [
    [b('^', v('x'), n(3)), 1.2, 3 * 1.2 ** 2],
    [f('sin', v('x')), 0.7, Math.cos(0.7)],
    [f('ln', v('x')), 1.7, 1 / 1.7],
    [b('*', f('exp', v('x')), v('x')), 0.4, Math.exp(0.4) * 1.4],
  ];
  for (const [expression, point, expected] of cases) {
    const derivative = differentiate(expression);
    const h = 1e-6;
    const numeric = (evaluate(expression, { x: point + h }) - evaluate(expression, { x: point - h })) / (2 * h);
    close(evaluate(derivative, { x: point }), numeric);
    close(numeric, expected);
  }
});

test('simplification applies constants, unary rules, identities, and powers conservatively', () => {
  assert.deepEqual(simplify(b('+', n(2), n(3))), n(5));
  assert.deepEqual(simplify(u(n(4))), n(-4));
  assert.deepEqual(simplify(u(u(v('x')))), v('x'));
  assert.deepEqual(simplify(u(v('x'), 'u+')), v('x'));
  assert.deepEqual(simplify(b('+', v('x'), n(0))), v('x'));
  assert.deepEqual(simplify(b('-', v('x'), n(0))), v('x'));
  assert.deepEqual(simplify(b('*', v('x'), n(1))), v('x'));
  assert.deepEqual(simplify(b('*', v('x'), n(0))), b('*', v('x'), n(0)));
  assert.deepEqual(simplify(b('*', n(0), n(5))), n(0));
  assert.deepEqual(simplify(b('*', n(5), n(0))), n(0));
  assert.deepEqual(simplify(b('*', n(0), b('+', n(2), n(3)))), n(0));
  assert.deepEqual(simplify(b('/', v('x'), n(1))), v('x'));
  assert.deepEqual(simplify(b('^', v('x'), n(1))), v('x'));
  assert.deepEqual(simplify(b('^', n(3), n(0))), n(1));
  assert.deepEqual(simplify(b('^', n(1), n(5))), n(1));
  assert.deepEqual(simplify(b('^', v('x'), n(0))), b('^', v('x'), n(0)));
  assert.deepEqual(simplify(b('^', n(0), n(0))), b('^', n(0), n(0)));
  assert.deepEqual(simplify(b('/', n(1), n(0))), b('/', n(1), n(0)));
});

test('simplification preserves undefined operand errors for zero products and unit powers', () => {
  const cases = ['0 * missing', 'missing * 0', '1 ^ missing'].map(parse);
  for (const expression of cases) {
    const simplified = simplify(expression);
    assert.deepEqual(simplified, expression);
    assert.throws(() => evaluate(expression), error => error.code === 'UNDEFINED_VARIABLE');
    assert.throws(() => evaluate(simplified), error => error.code === 'UNDEFINED_VARIABLE');
  }
});

test('simplification reduces derivative trees and preserves sampled values', () => {
  const source = differentiate(b('+', b('^', v('x'), n(2)), b('*', n(3), v('x'))));
  const reduced = simplify(source);
  assert.equal(notation.toInfix(reduced), '2 * x + (0 * x + 3)');
  for (const x of [-3, -0.5, 0, 0.75, 4]) {
    assert.ok(Math.abs(evaluate(source, { x }) - evaluate(reduced, { x })) < 1e-12);
  }
  assert.ok(expressionSize(reduced) <= expressionSize(source));
});

test('graph sampler evaluates assigned functions and auto-scales finite samples', () => {
  const graph = sampleGraph(parse('x^2 + a'), { a: 2 }, { xMin: -2, xMax: 2, samples: 5 });
  assert.deepEqual(graph.points.map(point => point.y), [6, 3, 2, 3, 6]);
  assert.ok(graph.yMin < 2 && graph.yMax > 6);
  assert.equal(graph.xMin, -2);
  assert.equal(graph.xMax, 2);
});

test('graph sampler marks undefined or non-finite domain samples as gaps', () => {
  const graph = sampleGraph(parse('1/x'), {}, { xMin: -1, xMax: 1, samples: 3, yMin: -10, yMax: 10 });
  assert.deepEqual(graph.points.map(point => point.y), [-1, null, 1]);
  assert.throws(() => sampleGraph(parse('x'), {}, { xMin: 1, xMax: 1 }), RangeError);
  assert.throws(() => sampleGraph(parse('x'), {}, { xMin: 0, xMax: 1, samples: 1 }), RangeError);
});

test('assignment parsing supports multiple editable values and reports invalid input', () => {
  assert.deepEqual(persistence.parseAssignments('x = 2\ny= -3.5'), { values: { x: 2, y: -3.5 }, error: null });
  assert.match(persistence.parseAssignments('x = 1\nx = 2').error, /more than once/);
  assert.match(persistence.parseAssignments('bad').error, /Invalid assignment/);
  assert.match(persistence.parseAssignments('x = Infinity').error, /finite/);
});

test('history and assignments persist through storage and handle corrupt data', () => {
  const data = new Map();
  const storage = {
    getItem: key => data.has(key) ? data.get(key) : null,
    setItem: (key, value) => data.set(key, value),
    removeItem: key => data.delete(key),
  };
  const entry = { id: 'a', expression: 'x+1', assignments: 'x=2', result: 3, createdAt: 123 };
  persistence.saveAssignments(storage, 'x=2\ny=4');
  assert.equal(persistence.loadAssignments(storage), 'x=2\ny=4');
  persistence.saveHistory(storage, [entry]);
  assert.deepEqual(persistence.loadHistory(storage), [entry]);
  persistence.clearHistory(storage);
  assert.deepEqual(persistence.loadHistory(storage), []);
  storage.setItem('calctree.history.v1', '{broken');
  assert.deepEqual(persistence.loadHistory(storage), []);
});

test('storage property access failures use a reusable in-memory fallback', () => {
  const fallback = persistence.createMemoryStorage();
  const failingGetter = () => { throw new Error('Storage access denied'); };
  const resolved = persistence.storageOrFallback(failingGetter, fallback);
  assert.equal(resolved, fallback);
  persistence.saveAssignments(resolved, 'x = 4');
  assert.equal(persistence.loadAssignments(persistence.storageOrFallback(failingGetter, fallback)), 'x = 4');
});

test('500 deterministic expressions agree with MathJS and closed-form references', () => {
  const cases = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures/expressions-500.json'), 'utf8'));
  assert.equal(cases.length, 500);
  for (const item of cases) {
    const actual = evaluate(parse(item.expression), item.assignments);
    const libraryReference = math.evaluate(item.expression, item.assignments);
    const relativeError = Math.abs(actual - item.expected) / Math.abs(item.expected);
    assert.ok(relativeError < 1e-12, `case ${item.id}: ${actual} vs ${item.expected}; relative error ${relativeError}`);
    const libraryRelativeError = Math.abs(actual - libraryReference) / Math.abs(libraryReference);
    assert.ok(libraryRelativeError < 1e-12, `mathjs case ${item.id}: ${actual} vs ${libraryReference}; relative error ${libraryRelativeError}`);
  }
});

test('recursive-descent and shunting-yard parsers agree on edge cases and generated inputs', () => {
  const examples = ['3 + 5 * 2', '(3 + 5) * 2', '2^3^2', '-2^2', '(-2)^2', '2^-3', '--2', '-(2+3)^2', 'sin(x^2)+3*x', 'cos(sin(x))', 'sqrt(x)', 'ln(x)', 'log(x+2)', 'exp(abs(y))', '(x^2+3*x+1)/(x+1)'];
  let seed = 0x51c0ffee;
  const random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 0x100000000; };
  const atom = depth => depth <= 0 ? ['x', 'y', '1', '2.5'][Math.floor(random() * 4)] : random() < .35 ? `(${expression(depth - 1)})` : ['x', 'y', '1', '2.5'][Math.floor(random() * 4)];
  const expression = depth => {
    if (depth <= 0) return atom(0);
    const choice = Math.floor(random() * 5);
    if (choice === 0) return `${random() < .5 ? '-' : '+'}${expression(depth - 1)}`;
    if (choice === 1) return `${['sin', 'cos', 'sqrt', 'ln', 'exp'][Math.floor(random() * 5)]}(${expression(depth - 1)})`;
    return `${atom(depth - 1)} ${['+', '-', '*', '/', '^'][Math.floor(random() * 5)]} ${atom(depth - 1)}`;
  };
  const generated = Array.from({ length: 400 }, () => expression(3));
  for (const source of [...examples, ...generated]) {
    assert.deepEqual(parseRecursiveDescent(tokenize(source)), parse(source), source);
  }
  for (const source of ['2+', '*2', '()', 'sin()', 'x(2)', '(x+1', '2(3)', 'x+y)']) {
    assert.throws(() => parseRecursiveDescent(tokenize(source)), ExpressionSyntaxError, source);
  }
});

test('postfix stack evaluation matches recursive AST evaluation and rejects malformed stacks', () => {
  const examples = ['(3+5)*2', '-2^2', '2^-3', 'sin(x)+y^2', 'log(x)+sqrt(y)', 'cos(sin(x))', 'tan(x)', 'ln(x)', 'exp(-x)', 'abs(-x)'];
  for (const source of examples) {
    const assignments = { x: 0.75, y: 2 };
    const tree = parse(source);
    const postfix = toPostfix(tokenize(source));
    assert.ok(Math.abs(evaluatePostfix(postfix, assignments) - evaluate(tree, assignments)) < 1e-12, source);
  }
  assert.throws(() => evaluatePostfix([{ type: 'OPERATOR', value: '+', position: 0 }]), error => error.code === 'INVALID_POSTFIX');
  assert.throws(() => evaluatePostfix([{ type: 'NUMBER', value: '1', position: 0 }, { type: 'NUMBER', value: '2', position: 1 }]), error => error.code === 'INVALID_POSTFIX');
  assert.throws(() => evaluatePostfix([{ type: 'IDENTIFIER', value: 'missing', position: 0 }]), error => error.code === 'UNDEFINED_VARIABLE');
});

test('postfix maximum stack depth is bounded by binary tree height plus one and is attainable', () => {
  const height = node => node.type === 'Binary' ? 1 + Math.max(height(node.left), height(node.right)) : 0;
  const expressions = ['a+b+c+d', 'a+(b+(c+d))', '(a+b)+(c+d)', 'a*(b+(c*(d+e)))'];
  for (const source of expressions) {
    const tree = parse(source);
    const peak = postfixMaximumStackDepth(toPostfix(tokenize(source)));
    assert.ok(peak <= height(tree) + 1, `${source}: peak=${peak}, height=${height(tree)}`);
  }
  const rightComb = 'a+(b+(c+(d+e)))';
  const rightTree = parse(rightComb);
  assert.equal(postfixMaximumStackDepth(toPostfix(tokenize(rightComb))), height(rightTree) + 1);
});

test('seeded finite-difference derivative checks cover 200 valid points', () => {
  const seedStart = 0xdecafbad;
  let seed = seedStart;
  const random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 0x100000000; };
  const cases = [
    { expr: 'x^3 + 2*x', d: x => 3 * x ** 2 + 2, sample: () => -3 + 6 * random() },
    { expr: 'sin(2*x)', d: x => 2 * Math.cos(2 * x), sample: () => -1.2 + 2.4 * random() },
    { expr: 'ln(x)', d: x => 1 / x, sample: () => 0.2 + 4 * random() },
    { expr: 'sqrt(x)', d: x => 0.5 / Math.sqrt(x), sample: () => 0.2 + 4 * random() },
    { expr: 'exp(x)/(x+2)', d: x => Math.exp(x) * (x + 1) / (x + 2) ** 2, sample: () => -1 + 2 * random() },
  ];
  const count = 200;
  for (let i = 0; i < count; i++) {
    const current = cases[i % cases.length];
    const x = current.sample();
    const ast = parse(current.expr);
    const symbolic = evaluate(differentiate(ast), { x });
    const h = 1e-5;
    const numeric = (evaluate(ast, { x: x + h }) - evaluate(ast, { x: x - h })) / (2 * h);
    const expected = current.d(x);
    assert.ok(Math.abs(symbolic - expected) < 1e-10 * Math.max(1, Math.abs(expected)), `seed=${seedStart}, case=${i}, x=${x}`);
    assert.ok(Math.abs(numeric - expected) < 2e-5 * Math.max(1, Math.abs(expected)), `finite difference seed=${seedStart}, case=${i}, x=${x}`);
  }
});

test('main calculation workflow integrates notation, calculus, graphing, and persisted history', () => {
  const source = 'x^2 + 3*x + 1';
  const assignments = { x: 2 };
  const tree = parse(source);
  assert.equal(evaluate(tree, assignments), 11);
  assert.equal(notation.toInfix(tree), 'x ^ 2 + 3 * x + 1');
  assert.equal(notation.toPrefix(tree), '+ + ^ x 2 * 3 x 1');
  assert.equal(notation.toInfix(simplify(differentiate(tree))), '2 * x + (0 * x + 3)');
  const graph = sampleGraph(tree, assignments, { xMin: -1, xMax: 1, samples: 5 });
  assert.equal(graph.points.length, 5);
  const data = new Map();
  const storage = { getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value), removeItem: key => data.delete(key) };
  const record = { id: 'workflow-1', expression: source, assignments: 'x = 2', result: 11, createdAt: 1 };
  persistence.saveHistory(storage, [record]);
  assert.deepEqual(persistence.loadHistory(storage)[0], record);
});

process.on('exit', () => fs.rmSync(temp, { recursive: true, force: true }));
