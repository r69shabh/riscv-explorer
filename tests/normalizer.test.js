'use strict';

const { test } = require('node:test');
const assert = require('node:assert');
const { normalizeJsonExt, normalizeManualExt, normalizeJsonSet, normalizeManualSet } = require('../src/normalizer');

test('normalizeJsonExt — strips rv_ prefix', () => {
  assert.strictEqual(normalizeJsonExt('rv_zba'), 'zba');
  assert.strictEqual(normalizeJsonExt('rv_i'), 'i');
  assert.strictEqual(normalizeJsonExt('rv_m'), 'm');
  assert.strictEqual(normalizeJsonExt('rv_zicsr'), 'zicsr');
});

test('normalizeJsonExt — strips rv32_ prefix', () => {
  assert.strictEqual(normalizeJsonExt('rv32_i'), 'i');
  assert.strictEqual(normalizeJsonExt('rv32_zfinx'), 'zfinx');
});

test('normalizeJsonExt — strips rv64_ prefix', () => {
  assert.strictEqual(normalizeJsonExt('rv64_i'), 'i');
  assert.strictEqual(normalizeJsonExt('rv64_zba'), 'zba');
});

test('normalizeJsonExt — handles strings without prefix', () => {
  assert.strictEqual(normalizeJsonExt('zba'), 'zba');
  assert.strictEqual(normalizeJsonExt('ZBA'), 'zba');
});

test('normalizeJsonExt — handles empty/edge cases', () => {
  assert.strictEqual(normalizeJsonExt(''), '');
  assert.strictEqual(normalizeJsonExt(undefined), undefined);
});

test('normalizeManualExt — lowercases', () => {
  assert.strictEqual(normalizeManualExt('Zba'), 'zba');
  assert.strictEqual(normalizeManualExt('Zicsr'), 'zicsr');
  assert.strictEqual(normalizeManualExt('M'), 'm');
  assert.strictEqual(normalizeManualExt('F'), 'f');
});

test('normalizeManualExt — handles empty/edge cases', () => {
  assert.strictEqual(normalizeManualExt(''), '');
  assert.strictEqual(normalizeManualExt(undefined), undefined);
});

test('normalizeJsonSet — normalizes a set', () => {
  const input = new Set(['rv_zba', 'rv64_i', 'rv_m']);
  const result = normalizeJsonSet(input);
  assert.deepStrictEqual(result, new Set(['zba', 'i', 'm']));
});

test('normalizeManualSet — normalizes a set', () => {
  const input = new Set(['Zba', 'M', 'F']);
  const result = normalizeManualSet(input);
  assert.deepStrictEqual(result, new Set(['zba', 'm', 'f']));
});
