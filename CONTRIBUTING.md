# Contributing

Thanks for helping improve Saudi bank SMS parsing for everyone.

## Adding a message format

1. Write a **synthetic** example message in the same format. Never paste a
   real SMS: redact account numbers, names, balances, and real amounts.
2. Add a failing test in `test/parser.test.js` describing the expected result.
3. Update `src/index.js` until the test passes.
4. Run `npm test` and open a pull request.

## Guidelines

- Keep the library dependency-free.
- When a message is ambiguous, return `unknown` rather than guessing.
- OTP messages must always be classified as `otp` with no code or amount in
  the output.
- Arabic and English variants of the same format should both be covered.
