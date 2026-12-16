const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { performance } = require('node:perf_hooks');
const ts = require('typescript');
const root = path.resolve(__dirname, '..');
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'calctree-bench-'));
const files = ['src/core/lexer/lexer.ts', 'src/core/expression/ast.ts', 'src/core/lexer/lexer.ts', 'src/core/parser/shuntingYard.ts', 'src/core/parser/recursiveDescent.ts', 'src/core/expression/evaluation.ts', 'src/core/expression/differentiation.ts', 'src/core/expression/simplification.ts'];
fs.writeFileSync(path.join(temp, 'package.json'), '{"type":"commonjs"}');
for (const relative of new Set(files)) {
  const target = path.join(temp, relative.replace(/\.ts$/, '.js'));
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, ts.transpileModule(fs.readFileSync(path.join(root, relative), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText);
}
const { tokenize } = require(path.join(temp, 'src/core/lexer/lexer.js'));
const shunting = require(path.join(temp, 'src/core/parser/shuntingYard.js'));
const { parseRecursiveDescent } = require(path.join(temp, 'src/core/parser/recursiveDescent.js'));
const { evaluate } = require(path.join(temp, 'src/core/expression/evaluation.js'));
const { differentiate } = require(path.join(temp, 'src/core/expression/differentiation.js'));
const { simplify } = require(path.join(temp, 'src/core/expression/simplification.js'));
const median = values => values.sort((a, b) => a - b)[Math.floor(values.length / 2)];
const results = [];
for (const terms of [10, 50, 100, 200]) {
  const source = Array.from({ length: terms }, (_, i) => `(x + ${i + 1})`).join(' + ');
  const tokens = tokenize(source);
  const tree = shunting.buildExpressionTree(shunting.toPostfix(tokens));
  const operations = {
    shuntingParse: () => shunting.buildExpressionTree(shunting.toPostfix(tokenize(source))),
    recursiveDescentParse: () => parseRecursiveDescent(tokenize(source)),
    evaluation: () => evaluate(tree, { x: 0.75 }),
    differentiation: () => differentiate(tree),
    simplification: () => simplify(tree),
  };
  const timings = {};
  for (const [name, operation] of Object.entries(operations)) {
    operation(); operation();
    const runs = [];
    for (let i = 0; i < 7; i++) {
      const start = performance.now(); operation(); runs.push(performance.now() - start);
    }
    timings[name] = Number(median(runs).toFixed(4));
  }
  results.push({ terms, inputLength: source.length, medianMs7Runs: timings });
}
process.stdout.write(`${JSON.stringify({ runtime: process.version, warmups: 2, measuredRuns: 7, statistic: 'median', results }, null, 2)}\n`);
process.on('exit', () => fs.rmSync(temp, { recursive: true, force: true }));
