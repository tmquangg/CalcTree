const fs = require('node:fs');
const path = require('node:path');

const cases = [];
for (let i = 0; i < 500; i++) {
  const x = 0.25 + (i % 100) / 20;
  const c = (i % 17) + 1;
  const kind = i % 5;
  let expression;
  let expected;
  if (kind === 0) { expression = `x + ${c}`; expected = x + c; }
  else if (kind === 1) { expression = `x * ${c}`; expected = x * c; }
  else if (kind === 2) { expression = `x ^ 2 + ${c}`; expected = x ** 2 + c; }
  else if (kind === 3) { expression = `sin(x) + ${c}`; expected = Math.sin(x) + c; }
  else { expression = `sqrt(x + ${c})`; expected = Math.sqrt(x + c); }
  cases.push({ id: i + 1, expression, assignments: { x }, expected });
}
const output = path.join(__dirname, 'fixtures', 'expressions-500.json');
fs.mkdirSync(path.dirname(output), { recursive: true });
fs.writeFileSync(output, `${JSON.stringify(cases, null, 2)}\n`);
process.stdout.write(`Generated ${cases.length} deterministic expression cases at ${output}\n`);
