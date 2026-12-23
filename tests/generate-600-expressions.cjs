const fs = require('node:fs');
const path = require('node:path');

const count = 600;
const initialSeed = 0x6ca1c0de;
let seed = initialSeed;
const random = () => {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 0x100000000;
};

const templates = [
  ['sum-difference', (x, y, c) => `x + y - ${c}`, ['+', '-'], []],
  ['product', (x, y, c) => `(x - y) * ${c}`, ['-', '*'], []],
  ['quotient', (x, y, c) => `-(x + ${c}) / (abs(y) + 1)`, ['+', '/', 'u-'], ['abs']],
  ['power-and-sum', (x, y, c) => `x ^ 2 + y + ${c}`, ['^', '+'], []],
  ['right-power', (x, y, c) => `2 ^ (x ^ 2) + ${c}`, ['^', '+'], []],
  ['trigonometric-pair', (x, y, c) => `sin(x) + cos(y) + ${c}`, ['+'], ['sin', 'cos']],
  ['tangent', (x, y, c) => `tan(x / 3) + ${c}`, ['/', '+'], ['tan']],
  ['square-root', (x, y, c) => `sqrt(x ^ 2 + y + ${c})`, ['^', '+'], ['sqrt']],
  ['natural-log', (x, y, c) => `ln(y + ${c}) + ${c}`, ['+'], ['ln']],
  ['base-ten-log', (x, y, c) => `log(y + ${c}) + ${c}`, ['+'], ['log']],
  ['exponential', (x, y, c) => `exp(x / 10) + ${c}`, ['/', '+'], ['exp']],
  ['absolute-value', (x, y, c) => `abs(x - y) + ${c}`, ['-', '+'], ['abs']],
  ['nested-functions', (x, y, c) => `cos(sin(x) + sqrt(y + ${c})) + ${c}`, ['+'], ['cos', 'sin', 'sqrt']],
  ['nested-logarithm', (x, y, c) => `sqrt(abs(x) + ln(y + ${c})) + ${c}`, ['+'], ['sqrt', 'abs', 'ln']],
  ['mixed-fraction', (x, y, c) => `(x + y * ${c}) / (abs(y) + ${c}) + 1`, ['+', '*', '/',], ['abs']],
  ['negative-base-square', (x, y, c) => `(-x) ^ 2 + y + ${c}`, ['u-', '^', '+'], []],
  ['nested-power', (x, y, c) => `(x + ${c}) ^ (y ^ 2)`, ['+', '^'], []],
  ['mixed-function-chain', (x, y, c) => `exp(sin(x / 5)) + log(abs(y) + ${c})`, ['/', '+'], ['exp', 'sin', 'log', 'abs']],
  ['parenthesized-subtraction', (x, y, c) => `(x - (y - ${c})) * (abs(x) + 1)`, ['-', '*', '+'], ['abs']],
  ['boundary-safe-root', (x, y, c) => `sqrt(y) + abs(x) + ${c}`, ['+',], ['sqrt', 'abs']],
  ['boundary-logarithm', (x, y, c) => `ln(y) + ${c}`, ['+'], ['ln']],
];

const cases = [];
for (let i = 0; i < count; i++) {
  let x = Number((random() * 3 - 1.5).toFixed(8));
  let y = Number((0.05 + random() * 2.95).toFixed(8));
  const c = i + 1;
  const [family, build, operators, functions] = templates[i % templates.length];
  if (family === 'boundary-safe-root') y = 0;
  if (family === 'boundary-logarithm') y = 1;
  if (family === 'tangent') x = 0;
  cases.push({
    id: i + 1,
    expression: build(x, y, c),
    assignments: { x, y },
    family,
    operators,
    functions,
  });
}

const expressions = cases.map(({ expression }) => expression);
if (new Set(expressions).size !== count) throw new Error('Generator produced duplicate expression strings.');

const output = path.join(__dirname, 'fixtures', 'expressions-600.json');
fs.mkdirSync(path.dirname(output), { recursive: true });
fs.writeFileSync(output, `${JSON.stringify({ seed: `0x${initialSeed.toString(16)}`, cases }, null, 2)}\n`);
process.stdout.write(`Generated ${cases.length} unique deterministic expression cases (seed 0x${initialSeed.toString(16)}) at ${output}\n`);
