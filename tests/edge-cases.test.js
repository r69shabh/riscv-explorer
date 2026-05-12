'use strict';

const { test } = require('node:test');
const assert = require('node:assert');
const path = require('path');
const fs = require('fs');

const { normalizeJsonExt, normalizeManualExt, normalizeJsonSet, normalizeManualSet } = require('../src/normalizer');
const { parseInstrDict } = require('../src/parser');
const { crossReference } = require('../src/crossReference');
const { buildExtensionGraph } = require('../src/graph');

// ═══════════════════════════════════════════
//  NORMALIZER — Null/Edge/Type Safety
// ═══════════════════════════════════════════

test('normalizeJsonExt — returns null for null input', () => {
  assert.strictEqual(normalizeJsonExt(null), null);
});

test('normalizeJsonExt — returns undefined for undefined input', () => {
  assert.strictEqual(normalizeJsonExt(undefined), undefined);
});

test('normalizeJsonExt — returns number as-is', () => {
  assert.strictEqual(normalizeJsonExt(42), 42);
});

test('normalizeJsonExt — returns boolean as-is', () => {
  assert.strictEqual(normalizeJsonExt(true), true);
});

test('normalizeJsonExt — returns empty string as-is', () => {
  assert.strictEqual(normalizeJsonExt(''), '');
});

test('normalizeJsonExt — bare "rv_" prefix (no extension name)', () => {
  assert.strictEqual(normalizeJsonExt('rv_'), '');
});

test('normalizeJsonExt — bare "rv64_" prefix (no extension name)', () => {
  assert.strictEqual(normalizeJsonExt('rv64_'), '');
});

test('normalizeJsonExt — bare "rv32_" prefix (no extension name)', () => {
  assert.strictEqual(normalizeJsonExt('rv32_'), '');
});

test('normalizeJsonExt — "rv" without underscore passes through', () => {
  assert.strictEqual(normalizeJsonExt('rv'), 'rv');
});

test('normalizeJsonExt — "rv64" without underscore passes through', () => {
  assert.strictEqual(normalizeJsonExt('rv64'), 'rv64');
});

test('normalizeJsonExt — tag without rv prefix passes through lowercased', () => {
  assert.strictEqual(normalizeJsonExt('Zba'), 'zba');
  assert.strictEqual(normalizeJsonExt('XYZ_CUSTOM'), 'xyz_custom');
});

test('normalizeJsonExt — handles nested rv_ prefix (unlikely but defensive)', () => {
  assert.strictEqual(normalizeJsonExt('rv_rv_zba'), 'rv_zba');
});

test('normalizeJsonExt — very long extension name', () => {
  const long = 'rv_' + 'x'.repeat(200);
  assert.strictEqual(normalizeJsonExt(long), 'x'.repeat(200));
});

test('normalizeManualExt — returns null for null input', () => {
  assert.strictEqual(normalizeManualExt(null), null);
});

test('normalizeManualExt — returns undefined for undefined input', () => {
  assert.strictEqual(normalizeManualExt(undefined), undefined);
});

test('normalizeManualExt — returns number as-is', () => {
  assert.strictEqual(normalizeManualExt(3), 3);
});

test('normalizeManualExt — empty string passes through', () => {
  assert.strictEqual(normalizeManualExt(''), '');
});

test('normalizeManualExt — handles already-lowercase input', () => {
  assert.strictEqual(normalizeManualExt('zicsr'), 'zicsr');
});

test('normalizeManualExt — handles mixed case', () => {
  assert.strictEqual(normalizeManualExt('ZiCsR'), 'zicsr');
});

test('normalizeJsonSet — null input returns empty set', () => {
  const result = normalizeJsonSet(null);
  assert.ok(result instanceof Set);
  assert.strictEqual(result.size, 0);
});

test('normalizeJsonSet — undefined input returns empty set', () => {
  const result = normalizeJsonSet(undefined);
  assert.ok(result instanceof Set);
  assert.strictEqual(result.size, 0);
});

test('normalizeJsonSet — array input works (iterable)', () => {
  const result = normalizeJsonSet(['rv_zba', 'rv64_i']);
  assert.deepStrictEqual(result, new Set(['zba', 'i']));
});

test('normalizeJsonSet — non-iterable object returns empty set', () => {
  const result = normalizeJsonSet({ a: 'rv_zba' });
  assert.strictEqual(result.size, 0);
});

test('normalizeManualSet — null input returns empty set', () => {
  const result = normalizeManualSet(null);
  assert.ok(result instanceof Set);
  assert.strictEqual(result.size, 0);
});

test('normalizeManualSet — undefined input returns empty set', () => {
  const result = normalizeManualSet(undefined);
  assert.ok(result instanceof Set);
  assert.strictEqual(result.size, 0);
});

// ═══════════════════════════════════════════
//  PARSER — Edge Cases
// ═══════════════════════════════════════════

test('parseInstrDict — handles malformed JSON file', async () => {
  const badPath = path.join(__dirname, 'fixtures', 'bad.json');
  fs.writeFileSync(badPath, 'not valid json{{{', 'utf-8');
  try {
    await assert.rejects(() => parseInstrDict(badPath), /Unexpected token/);
  } finally {
    fs.unlinkSync(badPath);
  }
});

test('parseInstrDict — handles empty JSON object', async () => {
  const emptyPath = path.join(__dirname, 'fixtures', 'empty.json');
  fs.writeFileSync(emptyPath, '{}', 'utf-8');
  try {
    const { grouped, multiExtension } = await parseInstrDict(emptyPath);
    assert.strictEqual(Object.keys(grouped).length, 0);
    assert.strictEqual(multiExtension.length, 0);
  } finally {
    fs.unlinkSync(emptyPath);
  }
});

test('parseInstrDict — instruction with missing "extension" key', async () => {
  const path_ = path.join(__dirname, 'fixtures', 'missing_ext.json');
  fs.writeFileSync(path_, JSON.stringify({
    "add": { "encoding": "..." },
    "sub": { "extension": ["rv_i"] }
  }), 'utf-8');
  try {
    const { grouped } = await parseInstrDict(path_);
    // add should be skipped since extension is missing
    assert.ok(!grouped['rv_i'] || !grouped['rv_i'].includes('add'));
  } finally {
    fs.unlinkSync(path_);
  }
});

test('parseInstrDict — instruction with extension as string instead of array', async () => {
  const path_ = path.join(__dirname, 'fixtures', 'string_ext.json');
  fs.writeFileSync(path_, JSON.stringify({
    "add": { "extension": "rv_i" }
  }), 'utf-8');
  try {
    const { grouped } = await parseInstrDict(path_);
    // should not crash; extension as string is not iterable correctly
    assert.strictEqual(Object.keys(grouped).length, 0);
  } finally {
    fs.unlinkSync(path_);
  }
});

test('parseInstrDict — duplicate mnemonics in same extension', async () => {
  const path_ = path.join(__dirname, 'fixtures', 'dups.json');
  fs.writeFileSync(path_, JSON.stringify({
    "add": { "extension": ["rv_i"] },
    "sub": { "extension": ["rv_i"] }
  }), 'utf-8');
  try {
    const { grouped } = await parseInstrDict(path_);
    assert.strictEqual(grouped['rv_i'].length, 2);
  } finally {
    fs.unlinkSync(path_);
  }
});

// ═══════════════════════════════════════════
//  CROSS-REFERENCE — Input Validation
// ═══════════════════════════════════════════

test('crossReference — null json set returns empty result', () => {
  const result = crossReference(null, new Set(['a']));
  assert.strictEqual(result.matched.size, 0);
  assert.strictEqual(result.jsonOnly.size, 0);
  assert.strictEqual(result.manualOnly.size, 0, 'all empty when input is invalid');
});

test('crossReference — null manual set returns empty result', () => {
  const result = crossReference(new Set(['a']), null);
  assert.strictEqual(result.matched.size, 0);
  assert.strictEqual(result.jsonOnly.size, 0, 'all empty when input is invalid');
  assert.strictEqual(result.manualOnly.size, 0);
});

test('crossReference — both null', () => {
  const result = crossReference(null, null);
  assert.strictEqual(result.matched.size, 0);
  assert.strictEqual(result.jsonOnly.size, 0);
  assert.strictEqual(result.manualOnly.size, 0);
});

test('crossReference — undefined arguments', () => {
  const result = crossReference(undefined, undefined);
  assert.strictEqual(result.matched.size, 0);
});

test('crossReference — plain object instead of Set', () => {
  const result = crossReference({ a: 1 }, new Set(['b']));
  assert.strictEqual(result.matched.size, 0);
});

test('crossReference — single shared extension', () => {
  const result = crossReference(new Set(['i']), new Set(['i']));
  assert.strictEqual(result.matched.size, 1);
  assert.strictEqual(result.jsonOnly.size, 0);
  assert.strictEqual(result.manualOnly.size, 0);
});

test('crossReference — case sensitivity in pre-normalized sets', () => {
  const result = crossReference(new Set(['Zba']), new Set(['zba']));
  assert.strictEqual(result.matched.size, 0, 'pre-normalized sets must match exactly');
});

// ═══════════════════════════════════════════
//  GRAPH — Edge Cases
// ═══════════════════════════════════════════

test('buildExtensionGraph — empty grouped returns empty map', () => {
  const result = buildExtensionGraph({});
  assert.ok(result instanceof Map);
  assert.strictEqual(result.size, 0);
});

test('buildExtensionGraph — null/undefined grouped returns empty map', () => {
  const result1 = buildExtensionGraph(null);
  const result2 = buildExtensionGraph(undefined);
  assert.strictEqual(result1.size, 0);
  assert.strictEqual(result2.size, 0);
});

test('buildExtensionGraph — single extension, no shared instructions', () => {
  const result = buildExtensionGraph({
    'rv_i': ['add', 'sub', 'or'],
  });
  assert.strictEqual(result.size, 0);
});

test('buildExtensionGraph — two extensions sharing one instruction', () => {
  const result = buildExtensionGraph({
    'rv_zba': ['sh1add', 'sh2add'],
    'rv64_zba': ['sh1add', 'add_uw'],
  });
  assert.strictEqual(result.size, 2);
  assert.ok(result.get('rv_zba').has('rv64_zba'));
  assert.ok(result.get('rv64_zba').has('rv_zba'));
});

test('buildExtensionGraph — three extensions all sharing one mnemonic', () => {
  const result = buildExtensionGraph({
    'rv_zkn': ['andn'],
    'rv_zks': ['andn'],
    'rv_zbkb': ['andn'],
  });
  assert.strictEqual(result.size, 3);
  assert.ok(result.get('rv_zkn').has('rv_zks'));
  assert.ok(result.get('rv_zkn').has('rv_zbkb'));
  assert.ok(result.get('rv_zks').has('rv_zbkb'));
});

test('buildExtensionGraph — extension with empty instruction list', () => {
  const result = buildExtensionGraph({
    'rv_i': ['add', 'sub'],
    'rv_empty': [],
  });
  assert.strictEqual(result.size, 0);
});

test('buildExtensionGraph — duplicate edges are not duplicated', () => {
  const result = buildExtensionGraph({
    'rv_a': ['shared1', 'shared2'],
    'rv_b': ['shared1', 'shared2'],
  });
  assert.strictEqual(result.get('rv_a').size, 1);
  assert.strictEqual(result.get('rv_b').size, 1);
});

// ═══════════════════════════════════════════
//  ESCAPE XML — Safety
// ═══════════════════════════════════════════

// We can't directly import escapeXml (it's not exported), but we can test
// that the SVG generation doesn't crash with edge-case node names.
test('escapeXml — indirectly tested via empty graph SVG generation', () => {
  const { generateSvgGraph } = require('../src/graph');
  const tmpPath = path.join(__dirname, 'fixtures', 'test_empty.svg.html');
  generateSvgGraph(new Map(), tmpPath);
  assert.ok(fs.existsSync(tmpPath));
  const content = fs.readFileSync(tmpPath, 'utf-8');
  assert.ok(content.includes('No connections'), 'empty graph message present');
  fs.unlinkSync(tmpPath);
});

test('escapeXml — indirectly tested via graph with special chars', () => {
  const { generateSvgGraph } = require('../src/graph');
  const adj = new Map();
  adj.set('rv_<test>', new Set());
  adj.set('rv_&amp', new Set());
  const tmpPath = path.join(__dirname, 'fixtures', 'test_special_chars.html');
  generateSvgGraph(adj, tmpPath);
  assert.ok(fs.existsSync(tmpPath));
  fs.unlinkSync(tmpPath);
});
