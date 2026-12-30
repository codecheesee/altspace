import { test } from 'node:test';
import assert from 'node:assert/strict';
import { evaluateSmartQuery } from './calc.ts';

const check = (query, expression, result, type, actionLabel) => {
  assert.deepEqual(evaluateSmartQuery(query), { expression, result, type, actionLabel });
};

// Reported by MikeAn2 in issue #7. Test exact display and copy payloads.
test('decimal to hexadecimal preserves adjacent integers above Number.MAX_SAFE_INTEGER', () => {
  check('9007199254740992 in hex', '9007199254740992 in Hexadecimal', '0x20000000000000', 'programmer', 'Copy Hex (Enter)');
  check('9007199254740993 in hex', '9007199254740993 in Hexadecimal', '0x20000000000001', 'programmer', 'Copy Hex (Enter)');
  check('18446744073709551615 to hex', '18446744073709551615 in Hexadecimal', '0xFFFFFFFFFFFFFFFF', 'programmer', 'Copy Hex (Enter)');
});

test('hexadecimal to decimal preserves all 64 bits and the existing display convention', () => {
  check('0x20000000000001 in dec', '0x20000000000001 in Decimal', '9007199254740993 (0d9007199254740993)', 'programmer', 'Copy Decimal (Enter)');
  check('  0Xffffffffffffffff TO DECIMAL  ', '0xFFFFFFFFFFFFFFFF in Decimal', '18446744073709551615 (0d18446744073709551615)', 'programmer', 'Copy Decimal (Enter)');
});

test('decimal to binary preserves the 64-bit maximum and adjacent values', () => {
  check('9007199254740993 in bin', '9007199254740993 in Binary', '0b1' + '0'.repeat(52) + '1', 'programmer', 'Copy Binary (Enter)');
  check('18446744073709551615 to bin', '18446744073709551615 in Binary', '0b' + '1'.repeat(64), 'programmer', 'Copy Binary (Enter)');
});

test('binary to decimal preserves all 64 bits', () => {
  const odd = '0b1' + '0'.repeat(52) + '1';
  check(odd + ' in dec', odd + ' in Decimal', '9007199254740993', 'programmer', 'Copy Decimal (Enter)');
  const maximum = '0b' + '1'.repeat(64);
  check(maximum + ' to decimal', maximum + ' in Decimal', '18446744073709551615', 'programmer', 'Copy Decimal (Enter)');
});

test('small numbers, zero, leading zeros, case and optional syntax remain compatible', () => {
  check('000255 HEX', '255 in Hexadecimal', '0xFF', 'programmer', 'Copy Hex (Enter)');
  check('0xff', '0xFF in Decimal', '255 (0d255)', 'programmer', 'Copy Decimal (Enter)');
  check('0x000', '0x000 in Decimal', '0 (0d0)', 'programmer', 'Copy Decimal (Enter)');
  check('000 in bin', '0 in Binary', '0b0', 'programmer', 'Copy Binary (Enter)');
  check('0B00101', '0b00101 in Decimal', '5', 'programmer', 'Copy Decimal (Enter)');
  check('0b000 in dec', '0b000 in Decimal', '0', 'programmer', 'Copy Decimal (Enter)');
});

test('round trips match exact powers of two and neighboring integers across all conversion paths', () => {
  for (let bit = 0n; bit <= 64n; bit++) {
    for (const n of [(1n << bit) - 1n, 1n << bit, (1n << bit) + 1n]) {
      const dec = n.toString();
      const hex = '0x' + n.toString(16).toUpperCase();
      const bin = '0b' + n.toString(2);
      assert.equal(evaluateSmartQuery(dec + ' in hex')?.result, hex);
      assert.equal(evaluateSmartQuery(hex + ' in dec')?.result, dec + ' (0d' + dec + ')');
      assert.equal(evaluateSmartQuery(dec + ' in bin')?.result, bin);
      assert.equal(evaluateSmartQuery(bin + ' in dec')?.result, dec);
    }
  }
});

test('malformed, fractional, and signed programmer conversion queries remain unsupported', () => {
  for (const query of ['0x', '0xG in dec', '0b102 in dec', '0b', '-15 in hex', '+15 in bin', '3.14 in hex', '-0xff in dec', '-0b101 in dec']) {
    assert.equal(evaluateSmartQuery(query), null, query);
  }
});

// Reported by 0machine0 in issue #8. Test both operators and unchanged format.
test('percentage off returns price to pay, while percentage of returns the portion', () => {
  check('20% off 500', '20% off 500', '400', 'math', 'Copy Answer (Enter)');
  check('20% of 500', '20% of 500', '100', 'math', 'Copy Answer (Enter)');
});

test('discount parsing supports decimals, mixed case, whitespace and number formatting', () => {
  check('  12.5 % OFF  99.99  ', '12.5% off 99.99', '87.4913', 'math', 'Copy Answer (Enter)');
  check('12.5% Of 99.99', '12.5% of 99.99', '12.4988', 'math', 'Copy Answer (Enter)');
  check('20% off 5000', '20% off 5000', '4,000', 'math', 'Copy Answer (Enter)');
});

test('zero, full, and above-100-percent inputs retain numeric semantics', () => {
  check('0% off 500', '0% off 500', '500', 'math', 'Copy Answer (Enter)');
  check('100% off 500', '100% off 500', '0', 'math', 'Copy Answer (Enter)');
  check('20% off 0', '20% off 0', '0', 'math', 'Copy Answer (Enter)');
  check('0% of 500', '0% of 500', '0', 'math', 'Copy Answer (Enter)');
  check('100% of 500', '100% of 500', '500', 'math', 'Copy Answer (Enter)');
  check('125% off 500', '125% off 500', '-125', 'math', 'Copy Answer (Enter)');
});

test('incomplete percentage queries are not interpreted as calculator results', () => {
  for (const query of ['20% off', '20% of', '20% offer 500', '20% off 500 extra', '20.5.6% off 500', '-20% off 500']) {
    assert.equal(evaluateSmartQuery(query), null, query);
  }
});

test('arithmetic remainder and ordinary math are unaffected', () => {
  check('20 % 7', '20 % 7', '6', 'math', 'Copy Result (Enter)');
  check('(2+3)*4', '(2+3)*4', '20', 'math', 'Copy Result (Enter)');
});
