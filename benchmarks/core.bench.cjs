const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { performance } = require('node:perf_hooks');
const ts = require('typescript');
const project = require(path.join(__dirname, '..', 'package.json'));
const lockfile = require(path.join(__dirname, '..', 'package-lock.json'));
const profileMode = process.argv.includes('--profile');
const operationsPerSample = profileMode ? 100 : 1;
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
const quantile = (values, probability) => {
  const sorted = [...values].sort((a, b) => a - b);
  const position = (sorted.length - 1) * probability;
  const lower = Math.floor(position);
  const upper = Math.ceil(position);
  return sorted[lower] + (sorted[upper] - sorted[lower]) * (position - lower);
};
const summarize = values => {
  const q1 = quantile(values, 0.25);
  const median = quantile(values, 0.5);
  const q3 = quantile(values, 0.75);
  return { medianMs: Number(median.toFixed(4)), q1Ms: Number(q1.toFixed(4)), q3Ms: Number(q3.toFixed(4)), iqrMs: Number((q3 - q1).toFixed(4)) };
};
const results = [];
for (const terms of [10, 50, 100, 200]) {
  const source = Array.from({ length: terms }, (_, i) => `(x + ${i + 1})`).join(' + ');
  const tokens = tokenize(source);
  const tree = shunting.buildExpressionTree(shunting.toPostfix(tokens));
  const operations = {
    lexing: () => tokenize(source),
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
      const start = performance.now();
      for (let iteration = 0; iteration < operationsPerSample; iteration++) operation();
      runs.push((performance.now() - start) / operationsPerSample);
    }
    timings[name] = summarize(runs);
  }
    results.push({ terms, inputLength: source.length, timings });
}
const cpu = os.cpus()[0];
process.stdout.write(`${JSON.stringify({
  environment: {
    node: process.version,
    npm: process.env.npm_config_user_agent?.match(/npm\/(\S+)/)?.[1] ?? 'not reported',
    v8: process.versions.v8,
    typescript: lockfile.packages['node_modules/typescript'].version,
    mathjs: lockfile.packages['node_modules/mathjs'].version,
    vite: lockfile.packages['node_modules/vite'].version,
    platform: `${os.platform()} ${os.release()}`,
    architecture: os.arch(),
    cpu: cpu ? `${cpu.model} (${os.cpus().length} logical cores)` : 'not reported',
    totalMemoryBytes: os.totalmem(),
  },
  warmups: 2,
  measuredRuns: 7,
  operationsPerSample,
  statistic: 'median and IQR (Q3 - Q1; linear interpolation)',
  results,
}, null, 2)}\n`);
process.on('exit', () => fs.rmSync(temp, { recursive: true, force: true }));
