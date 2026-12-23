const { spawnSync } = require('node:child_process');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const c8 = path.join(root, 'node_modules', 'c8', 'bin', 'c8.js');
const fs = require('node:fs');
try {
  const result = spawnSync(process.execPath, [
    c8,
    '--all',
    '--allowExternal',
    '--include=**/*.js',
    '--exclude=tests/**',
    '--exclude=node_modules/**',
    '--exclude=dist/**',
    '--exclude=.stryker-tmp/**',
    '--exclude=reports/**',
    '--exclude=benchmarks/**',
    '--exclude=e2e/**',
    '--exclude=eslint.config.js',
    '--reporter=text',
    '--reporter=json-summary',
    '--check-coverage',
    '--branches=85',
    'node',
    '--test',
    'tests/core.test.cjs',
  ], {
    cwd: root,
    stdio: 'inherit',
    env: { ...process.env, CALCTREE_COVERAGE: '1' },
  });

  if (result.error) throw result.error;
  process.exitCode = result.status ?? 1;
} finally {
  fs.rmSync(path.join(root, 'coverage-transpiled'), { recursive: true, force: true });
}
