// async, mutating, rejecting: all held
const sortInPlace = async (xs) => {
  if (xs.some((x) => Number.isNaN(x))) throw new TypeError('NaN in list');
  xs.sort((a, b) => a - b);
  return xs.length;
};
contract('sortInPlace', sortInPlace, {
  inputs: [gen.array(gen.any(gen.int(), gen.float({ finite: true }), NaN))],
  mutates: true,
  ensures: [
    { says: 'returns the length', from: 'test', check: (r, xs) => r === xs.length },
    { says: 'the list ends up in order', from: 'test', check: (r, xs) => xs.every((x, i) => i === 0 || xs[i - 1] <= x) },
    { says: 'the same items as before', from: 'test', check: (r, xs, old) => same([...xs].sort(), [...old[0]].sort()) },
  ],
  rejects: [{ says: 'throws TypeError when the list has NaN', from: 'test', when: (xs) => xs.some((x) => Number.isNaN(x)), check: (e) => e instanceof TypeError }],
});
contract('clamp', (n, lo, hi) => Math.min(hi, Math.max(lo, n)), {
  inputs: [gen.float({ finite: true }), gen.int(-5, 0), gen.int(0, 5)],
  ensures: [{ says: 'stays inside the range', from: 'test', check: (r, n, lo, hi) => r >= lo && r <= hi }],
});
