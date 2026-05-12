'use strict';

const fs = require('fs');
const path = require('path');

/**
 * Fetches instr_dict.json from URL (or loads from local path).
 * Groups instructions by extension tag.
 * @param {string} source - URL or file path
 * @returns {Promise<{grouped: Object, multiExtension: Array}>}
 */
async function parseInstrDict(source) {
  let data;
  if (source.startsWith('http://') || source.startsWith('https://')) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 30000);
      const res = await fetch(source, { signal: controller.signal });
      clearTimeout(timeout);
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}: ${res.statusText}`);
      }
      data = await res.json();
    } catch (err) {
      console.error(`Fetch from ${source} failed: ${err.message}`);
      const localPath = path.join(__dirname, '..', 'instr_dict.json');
      console.error(`Attempting local fallback: ${localPath}`);
      if (!fs.existsSync(localPath)) {
        throw new Error(
          `Could not fetch instr_dict.json and no local copy found at ${localPath}. ` +
          'Please ensure you have internet access or place a local copy.'
        );
      }
      data = JSON.parse(fs.readFileSync(localPath, 'utf-8'));
    }
  } else {
    if (!fs.existsSync(source)) {
      throw new Error(`File not found: ${source}`);
    }
    data = JSON.parse(fs.readFileSync(source, 'utf-8'));
  }

  const grouped = {};
  const multiExtension = [];

  for (const [mnemonic, entry] of Object.entries(data)) {
    const extensions = entry.extension;
    if (!extensions || !Array.isArray(extensions) || extensions.length === 0) {
      if (!extensions || extensions.length === 0) {
        process.stderr.write(`[warn] Instruction "${mnemonic}" has empty extension array — skipped\n`);
      }
      continue;
    }

    for (const ext of extensions) {
      if (!grouped[ext]) {
        grouped[ext] = [];
      }
      grouped[ext].push(mnemonic);
    }

    if (extensions.length > 1) {
      multiExtension.push({ mnemonic, extensions });
    }
  }

  return { grouped, multiExtension };
}

/**
 * Prints formatted summary table to stdout.
 * @param {Object} grouped - { "rv_zba": ["sh1add", ...], ... }
 */
function printSummaryTable(grouped) {
  const entries = Object.entries(grouped);

  if (entries.length === 0) {
    console.log('(no extension groups found)');
    return;
  }

  entries.sort((a, b) => b[1].length - a[1].length);

  const extColWidth = Math.max(17, ...entries.map(([k]) => k.length));
  const countColWidth = 5;
  const exampleColWidth = 7;

  const sep = '─'.repeat(extColWidth + countColWidth + exampleColWidth + 8);
  const rule = '─'.repeat(extColWidth) + '─┼─' + '─'.repeat(countColWidth) + '─┼─' + '─'.repeat(exampleColWidth);

  console.log(
    'Extension'.padEnd(extColWidth) + ' │ ' +
    'Count'.padStart(countColWidth) + ' │ ' +
    'Example'.padEnd(exampleColWidth)
  );
  console.log(rule);

  for (const [ext, instrs] of entries) {
    console.log(
      ext.padEnd(extColWidth) + ' │ ' +
      String(instrs.length).padStart(countColWidth) + ' │ ' +
      (instrs[0] || '').padEnd(exampleColWidth)
    );
  }

  const totalInstrs = entries.reduce((sum, [, instrs]) => sum + instrs.length, 0);
  console.log(sep);
  console.log(
    `Total: ${entries.length} extension groups, ${totalInstrs} instruction entries`
  );
}

/**
 * Prints instructions belonging to more than one extension.
 * @param {Array} multiExtension
 */
function printMultiExtensionInstructions(multiExtension) {
  if (multiExtension.length === 0) {
    console.log('\nNo instructions belong to multiple extensions.');
    return;
  }
  console.log(`\n${multiExtension.length} instruction(s) belong to multiple extensions:\n`);

  const mnemonicWidth = Math.max(8, ...multiExtension.map(e => e.mnemonic.length));
  for (const { mnemonic, extensions } of multiExtension) {
    console.log(`  ${mnemonic.padEnd(mnemonicWidth)} → ${extensions.join(', ')}`);
  }
}

module.exports = { parseInstrDict, printSummaryTable, printMultiExtensionInstructions };
