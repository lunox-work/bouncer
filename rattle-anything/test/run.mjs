// The runners against the two examples: same findings from both, by exit code and report.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const tmp = mkdtempSync(join(tmpdir(), 'rattle-test-'));
const scripts = join(root, 'skills/rattle-anything/scripts');
const status = (report, says) => report.clauses.find((c) => c.says.includes(says))?.status;

for (const seed of [1, 7, 4242]) {
  const out = join(tmp, `js-${seed}.json`);
  const r = spawnSync('node', [join(scripts, 'rattle.mjs'), join(root, 'examples/duration.contract.mjs'), '--seed', String(seed), '--json', out], { encoding: 'utf8' });
  assert.equal(r.status, 1, r.stdout + r.stderr);
  const [report] = JSON.parse(readFileSync(out, 'utf8'));
  assert.equal(status(report, 'whole number of milliseconds'), 'held');
  assert.equal(status(report, 'reads back as the input'), 'broke');
  assert.equal(status(report, 'throws RangeError'), 'broke');
  // shrunk to the smallest inputs that break each clause
  assert.deepEqual(report.clauses.find((c) => c.says.includes('reads back')).args, ['"0s"']);
  assert.deepEqual(report.clauses.find((c) => c.says.includes('throws RangeError')).args, ['"0"']);
  assert.equal(report.unsaid.length, 2);
  assert.match(report.unsaid[0].today, /^returns 300000$/);
  assert.match(r.stdout, /Not a proof: 10,000 inputs tried, not all inputs\./);

  const py = join(tmp, `py-${seed}.json`);
  const p = spawnSync('python3', [join(scripts, 'rattle.py'), join(root, 'examples/pricing_contract.py'), '--seed', String(seed), '--json', py], { encoding: 'utf8' });
  assert.equal(p.status, 1, p.stdout + p.stderr);
  const [discount, split] = JSON.parse(readFileSync(py, 'utf8'));
  assert.ok(discount.clauses.every((c) => c.status === 'held'));
  assert.equal(status(split, 'add up to the amount'), 'broke');
  assert.deepEqual(split.clauses.find((c) => c.says.includes('add up')).args, ['1', '2']);
  assert.equal(status(split, 'differ by more than one cent'), 'held');
}

// a contract that can't run exits 2, a clean one exits 0
const none = spawnSync('node', [join(scripts, 'rattle.mjs'), join(root, 'test/fixtures/empty.contract.mjs')], { encoding: 'utf8' });
assert.equal(none.status, 2, none.stdout + none.stderr);
const clean = spawnSync('node', [join(scripts, 'rattle.mjs'), join(root, 'test/fixtures/clean.contract.mjs'), '--runs', '2000'], { encoding: 'utf8' });
assert.equal(clean.status, 0, clean.stdout + clean.stderr);
assert.match(clean.stdout, /All 2: 0 broke · 7 held · 0 unsaid/);
// --surface leaves the bodies out and keeps the promises, in both runners
const ts = spawnSync('node', [join(scripts, 'rattle.mjs'), '--surface', join(root, 'examples/duration.ts')], { encoding: 'utf8' });
assert.match(ts.stdout, /Throws a RangeError for anything that is not digits followed by a unit/);
assert.match(ts.stdout, /export function parseDuration\(text: string\): number \{ … \}/);
assert.doesNotMatch(ts.stdout, /parseInt|3_600_000/);
const py = spawnSync('python3', [join(scripts, 'rattle.py'), '--surface', join(root, 'examples/pricing.py')], { encoding: 'utf8' });
assert.match(py.stdout, /def split_evenly\(cents: int, people: int\) -> list:/);
assert.match(py.stdout, /The shares add up to cents exactly/);
assert.doesNotMatch(py.stdout, /share = cents/);

// a call that never comes back stops the run with exit 2, in both runners
const spin = join(tmp, 'spin.contract.mjs');
writeFileSync(spin, "contract('spin', (n) => { while (n === 7) {} return n; }, { inputs: [gen.int(0, 10)], ensures: [{ says: 'gives n back', from: 't', check: (r, n) => r === n }] });\n");
const hung = spawnSync('node', [join(scripts, 'rattle.mjs'), spin, '--hang', '2'], { encoding: 'utf8' });
assert.equal(hung.status, 2, hung.stdout + hung.stderr);
assert.match(hung.stderr, /did not come back for 2 s/);
const spinPy = join(tmp, 'spin_contract.py');
writeFileSync(spinPy, 'def spin(n):\n    while n == 7:\n        pass\n    return n\ncontract("spin", spin, inputs=[gen.int(0, 10)], ensures=[{"says": "gives n back", "from": "t", "check": lambda r, n: r == n}])\n');
const hungPy = spawnSync('python3', [join(scripts, 'rattle.py'), spinPy, '--hang', '2'], { encoding: 'utf8' });
assert.equal(hungPy.status, 2, hungPy.stdout + hungPy.stderr);
assert.match(hungPy.stderr, /spin\(7\) did not come back for 2 s/);

// a clause no input reached is untried, not held
const thin = join(tmp, 'thin.contract.mjs');
writeFileSync(thin, "contract('half', (n) => n / 2, { inputs: [gen.int(0, 10)], ensures: [{ says: 'negative stays negative', from: 't', when: (n) => n < 0, check: (r) => r < 0 }], rejects: [{ says: 'throws over 100', from: 't', when: (n) => n > 100 }] });\n");
const untried = spawnSync('node', [join(scripts, 'rattle.mjs'), thin, '--runs', '300'], { encoding: 'utf8' });
assert.match(untried.stdout, /0 broke · 1 held · 2 untried/);

console.log('ok');
