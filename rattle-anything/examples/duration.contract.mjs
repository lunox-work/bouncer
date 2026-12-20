import { parseDuration, formatDuration } from './duration.ts';

const valid = gen.map(gen.tuple(gen.nat(100000), gen.of('s', 'ms', 'm', 'h')), ([n, unit]) => `${n}${unit}`);
const isValid = (t) => /^\d+(ms|s|m|h)$/.test(t);

contract('parseDuration', parseDuration, {
  file: 'examples/duration.ts',
  inputs: [gen.any(valid, gen.string({ max: 8 }))],
  ensures: [
    { says: 'result is a whole number of milliseconds, never negative', from: 'doc comment: "Returns a whole number of milliseconds, never negative"', check: (r) => Number.isSafeInteger(r) && r >= 0 },
    { says: 'formatting the result reads back as the input', from: 'formatDuration doc: "formatDuration(parseDuration(x)) reads back as x"', check: (r, t) => !isValid(t) || formatDuration(r) === t },
  ],
  rejects: [
    { says: 'throws RangeError unless digits followed by a unit', from: 'doc comment: "Throws a RangeError for anything that is not digits followed by a unit"', when: (t) => !isValid(t), check: (e) => e instanceof RangeError },
  ],
  pure: true,
  unsaid: [
    { ask: 'Is whitespace around the text allowed?', input: [' 5m '], instead: 'throw' },
    { ask: 'What does a number too large for exact milliseconds do?', input: ['99999999999999999999h'] },
  ],
});
