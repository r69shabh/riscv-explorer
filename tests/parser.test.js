'use strict';

const { test } = require('node:test');
const assert = require('node:assert');
const path = require('path');
const { parseInstrDict } = require('../src/parser');

const FIXTURE_PATH = path.join(__dirname, 'fixtures', 'sample_instr_dict.json');

test('parseInstrDict — groups instructions by extension', async () => {
  const { grouped } = await parseInstrDict(FIXTURE_PATH);

  assert.ok(grouped['rv_i'], 'Should have rv_i group');
  assert.ok(Array.isArray(grouped['rv_i']), 'rv_i should be an array');
  assert.ok(grouped['rv_i'].includes('add'), 'rv_i should include add');
  assert.ok(grouped['rv_i'].includes('addi'), 'rv_i should include addi');

  assert.ok(grouped['rv64_i'], 'Should have rv64_i group');
  assert.ok(grouped['rv64_i'].includes('addiw'), 'rv64_i should include addiw');
  assert.ok(grouped['rv64_i'].includes('addw'), 'rv64_i should include addw');

  assert.ok(grouped['rv_zba'], 'Should have rv_zba group');
  assert.ok(grouped['rv_zba'].includes('sh1add'), 'rv_zba should include sh1add');

  assert.ok(grouped['rv64_zba'], 'Should have rv64_zba group');
  assert.ok(grouped['rv64_zba'].includes('add_uw'), 'rv64_zba should include add_uw');

  assert.ok(grouped['rv_m'], 'Should have rv_m group');
  assert.ok(grouped['rv_m'].includes('mul'), 'rv_m should include mul');
});

test('parseInstrDict — detects multi-extension instructions', async () => {
  const { multiExtension } = await parseInstrDict(FIXTURE_PATH);

  // sh1add_uw belongs to both rv64_zba and rv_zba
  const sh1addUw = multiExtension.find(e => e.mnemonic === 'sh1add_uw');
  assert.ok(sh1addUw, 'sh1add_uw should be in multiExtension');
  assert.deepStrictEqual(
    sh1addUw.extensions.sort(),
    ['rv64_zba', 'rv_zba'].sort()
  );

  // fence belongs to both rv_i and rv_zifencei
  const fence = multiExtension.find(e => e.mnemonic === 'fence');
  assert.ok(fence, 'fence should be in multiExtension');
  assert.deepStrictEqual(
    fence.extensions.sort(),
    ['rv_i', 'rv_zifencei'].sort()
  );
});

test('parseInstrDict — instruction count per group', async () => {
  const { grouped } = await parseInstrDict(FIXTURE_PATH);

  assert.strictEqual(grouped['rv_i'].length, 3, 'rv_i should have 3 instructions');
  assert.strictEqual(grouped['rv64_i'].length, 2, 'rv64_i should have 2 instructions');
  assert.strictEqual(grouped['rv_zba'].length, 2, 'rv_zba should have 2 instructions');
  assert.strictEqual(grouped['rv64_zba'].length, 2, 'rv64_zba should have 2 instructions');
  assert.strictEqual(grouped['rv_m'].length, 2, 'rv_m should have 2 instructions');
});

test('parseInstrDict — throws on non-existent file', async () => {
  await assert.rejects(
    () => parseInstrDict('/nonexistent/file.json'),
    /File not found/
  );
});
