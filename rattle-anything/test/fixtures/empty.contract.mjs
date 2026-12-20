// every input fails `requires`: nothing can be tried, so the runner must not report a clean card
contract('never', (n) => n, {
  inputs: [gen.int(0, 10)],
  requires: [{ says: 'n is above 100', check: (n) => n > 100 }],
  ensures: [{ says: 'gives n back', from: 'test', check: (r, n) => r === n }],
});
