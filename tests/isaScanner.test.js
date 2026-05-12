'use strict';

const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const { fetchIsaManual, extractExtensionsFromManual } = require('../src/isaScanner');

test('fetchIsaManual — null destDir returns null', () => {
  const result = fetchIsaManual(null);
  assert.strictEqual(result, null);
});

test('fetchIsaManual — undefined destDir returns null', () => {
  const result = fetchIsaManual(undefined);
  assert.strictEqual(result, null);
});

test('fetchIsaManual — empty string destDir returns null', () => {
  const result = fetchIsaManual('');
  assert.strictEqual(result, null);
});

test('fetchIsaManual — number destDir returns null', () => {
  const result = fetchIsaManual(42);
  assert.strictEqual(result, null);
});

test('extractExtensionsFromManual — null srcDir returns empty set', () => {
  const result = extractExtensionsFromManual(null);
  assert.ok(result instanceof Set);
  assert.strictEqual(result.size, 0);
});

test('extractExtensionsFromManual — non-existent srcDir returns empty set', () => {
  const result = extractExtensionsFromManual('/nonexistent/path/12345');
  assert.ok(result instanceof Set);
  assert.strictEqual(result.size, 0);
});

test('extractExtensionsFromManual — empty adoc directory returns empty set', () => {
  const tmpDir = path.join(__dirname, 'fixtures', 'empty_adoc_dir');
  fs.mkdirSync(tmpDir, { recursive: true });
  try {
    const result = extractExtensionsFromManual(tmpDir);
    assert.strictEqual(result.size, 0);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('extractExtensionsFromManual — extracts from filename "zba.adoc"', () => {
  const tmpDir = path.join(__dirname, 'fixtures', 'test_zba_dir');
  fs.mkdirSync(tmpDir, { recursive: true });
  fs.writeFileSync(path.join(tmpDir, 'zba.adoc'), '= Zba extension\nsome content', 'utf-8');
  try {
    const result = extractExtensionsFromManual(tmpDir);
    assert.ok(result.has('zba'), 'should find zba from filename');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('extractExtensionsFromManual — extracts from filename "m-st-ext.adoc"', () => {
  const tmpDir = path.join(__dirname, 'fixtures', 'test_m_dir');
  fs.mkdirSync(tmpDir, { recursive: true });
  fs.writeFileSync(path.join(tmpDir, 'm-st-ext.adoc'), '= M extension', 'utf-8');
  try {
    const result = extractExtensionsFromManual(tmpDir);
    assert.ok(result.has('m'), 'should find "m" from filename component');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('extractExtensionsFromManual — multi-letter regex matches in content', () => {
  const tmpDir = path.join(__dirname, 'fixtures', 'test_content_dir');
  fs.mkdirSync(tmpDir, { recursive: true });
  fs.writeFileSync(path.join(tmpDir, 'test.adoc'), 'The Zicsr and Zifencei extensions are defined here.\nAlso Zbaext should not match.', 'utf-8');
  try {
    const result = extractExtensionsFromManual(tmpDir);
    assert.ok(result.has('zicsr'), 'should find Zicsr');
    assert.ok(result.has('zifencei'), 'should find Zifencei');
    assert.ok(!result.has('zba'), 'Zbaext should NOT match Zba due to word boundary');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('extractExtensionsFromManual — handles .adoc files with UTF-8 BOM', () => {
  const tmpDir = path.join(__dirname, 'fixtures', 'test_bom_dir');
  fs.mkdirSync(tmpDir, { recursive: true });
  fs.writeFileSync(path.join(tmpDir, 'bom.adoc'), '\uFEFF= Zicsr extension\n', 'utf-8');
  try {
    const result = extractExtensionsFromManual(tmpDir);
    // BOM shouldn't prevent regex from matching
    assert.ok(result.has('zicsr'), 'should find Zicsr even with BOM');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('extractExtensionsFromManual — handles unsupported single-letter in prose (should not match)', () => {
  const tmpDir = path.join(__dirname, 'fixtures', 'test_prose_dir');
  fs.mkdirSync(tmpDir, { recursive: true });
  fs.writeFileSync(path.join(tmpDir, 'prose.adoc'), 'The letter M appears frequently in regular English text but is not an extension here.', 'utf-8');
  try {
    const result = extractExtensionsFromManual(tmpDir);
    // 'M' in plain prose without heading/extension context should NOT match
    assert.ok(!result.has('m'), 'prose "M" should not be matched as extension');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('extractExtensionsFromManual — handles single-letter in heading context', () => {
  const tmpDir = path.join(__dirname, 'fixtures', 'test_heading_dir');
  fs.mkdirSync(tmpDir, { recursive: true });
  fs.writeFileSync(path.join(tmpDir, 'heading.adoc'), '== "M" Standard Extension for Integer Multiplication\n\nThe M extension adds multiply instructions.', 'utf-8');
  try {
    const result = extractExtensionsFromManual(tmpDir);
    assert.ok(result.has('m'), 'should find M in heading context');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('extractExtensionsFromManual — handles single-letter near "extension" keyword', () => {
  const tmpDir = path.join(__dirname, 'fixtures', 'test_context_dir');
  fs.mkdirSync(tmpDir, { recursive: true });
  fs.writeFileSync(path.join(tmpDir, 'context.adoc'), 'The F extension provides single-precision floating-point support.', 'utf-8');
  try {
    const result = extractExtensionsFromManual(tmpDir);
    assert.ok(result.has('f'), 'should find F near "extension" keyword');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('extractExtensionsFromManual — handles deeply nested directories', () => {
  const tmpDir = path.join(__dirname, 'fixtures', 'nested');
  const deepDir = path.join(tmpDir, 'a', 'b', 'c');
  fs.mkdirSync(deepDir, { recursive: true });
  fs.writeFileSync(path.join(deepDir, 'deep.adoc'), 'Zba extension\n', 'utf-8');
  try {
    const result = extractExtensionsFromManual(tmpDir);
    assert.ok(result.has('zba'), 'should find extension in deeply nested dir');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('extractExtensionsFromManual — handles binary file disguised as .adoc', () => {
  const tmpDir = path.join(__dirname, 'fixtures', 'binary_adoc');
  fs.mkdirSync(tmpDir, { recursive: true });
  fs.writeFileSync(path.join(tmpDir, 'binary.adoc'), Buffer.from([0x80, 0x81, 0x82, 0xFF, 0xFE]));
  try {
    // Should not crash — should skip or handle gracefully
    const result = extractExtensionsFromManual(tmpDir);
    assert.ok(result instanceof Set, 'should return a Set without crashing');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
