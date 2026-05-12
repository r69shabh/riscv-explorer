'use strict';

const { test } = require('node:test');
const assert = require('node:assert');
const { crossReference } = require('../src/crossReference');

test('crossReference — matches common extensions', () => {
  const jsonSet = new Set(['i', 'm', 'zba', 'zicsr', 'custom_only']);
  const manualSet = new Set(['i', 'm', 'zba', 'manual_only_ext']);

  const result = crossReference(jsonSet, manualSet);

  assert.deepStrictEqual(result.matched, new Set(['i', 'm', 'zba']));
  assert.deepStrictEqual(result.jsonOnly, new Set(['zicsr', 'custom_only']));
  assert.deepStrictEqual(result.manualOnly, new Set(['manual_only_ext']));
});

test('crossReference — all matched', () => {
  const jsonSet = new Set(['i', 'm', 'f']);
  const manualSet = new Set(['i', 'm', 'f']);

  const result = crossReference(jsonSet, manualSet);

  assert.deepStrictEqual(result.matched, new Set(['i', 'm', 'f']));
  assert.strictEqual(result.jsonOnly.size, 0);
  assert.strictEqual(result.manualOnly.size, 0);
});

test('crossReference — none matched', () => {
  const jsonSet = new Set(['a', 'b']);
  const manualSet = new Set(['c', 'd']);

  const result = crossReference(jsonSet, manualSet);

  assert.strictEqual(result.matched.size, 0);
  assert.deepStrictEqual(result.jsonOnly, new Set(['a', 'b']));
  assert.deepStrictEqual(result.manualOnly, new Set(['c', 'd']));
});

test('crossReference — empty sets', () => {
  const jsonSet = new Set();
  const manualSet = new Set();

  const result = crossReference(jsonSet, manualSet);

  assert.strictEqual(result.matched.size, 0);
  assert.strictEqual(result.jsonOnly.size, 0);
  assert.strictEqual(result.manualOnly.size, 0);
});

test('crossReference — one side empty', () => {
  const jsonSet = new Set(['i', 'm']);
  const manualSet = new Set();

  const result = crossReference(jsonSet, manualSet);

  assert.strictEqual(result.matched.size, 0);
  assert.deepStrictEqual(result.jsonOnly, new Set(['i', 'm']));
  assert.strictEqual(result.manualOnly.size, 0);
});
