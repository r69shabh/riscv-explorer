'use strict';

const path = require('path');
const { parseInstrDict, printSummaryTable, printMultiExtensionInstructions } = require('./src/parser');
const { normalizeJsonExt } = require('./src/normalizer');
const { fetchIsaManual, extractExtensionsFromManual } = require('./src/isaScanner');
const { crossReference, printCrossReferenceReport } = require('./src/crossReference');
const { buildExtensionGraph, printTextGraph, generateSvgGraph } = require('./src/graph');

const INSTR_DICT_URL = 'https://raw.githubusercontent.com/rpsene/riscv-extensions-landscape/main/src/instr_dict.json';
const ISA_CACHE_DIR = path.join(__dirname, 'isa-manual-cache');

async function main() {
  console.log('═══════════════════════════════════════════');
  console.log('  RISC-V Instruction Set Explorer');
  console.log('  LFX Mentorship Challenge Submission');
  console.log('═══════════════════════════════════════════\n');

  // ── TIER 1 ─────────────────────────────────────────────────────────
  console.log('▶ TIER 1 — Instruction Set Parsing\n');
  const { grouped, multiExtension } = await parseInstrDict(INSTR_DICT_URL);
  printSummaryTable(grouped);
  printMultiExtensionInstructions(multiExtension);

  // ── TIER 2 ─────────────────────────────────────────────────────────
  console.log('\n▶ TIER 2 — Cross-Reference with ISA Manual\n');
  const isaSrcDir = fetchIsaManual(ISA_CACHE_DIR);
  const manualExtensions = extractExtensionsFromManual(isaSrcDir);

  // Normalize the extension tag KEYS of grouped
  const jsonExtensionsNormalized = new Set();
  for (const ext of Object.keys(grouped)) {
    jsonExtensionsNormalized.add(normalizeJsonExt(ext));
  }

  const result = crossReference(jsonExtensionsNormalized, manualExtensions);
  printCrossReferenceReport(result);

  // ── TIER 3 ─────────────────────────────────────────────────────────
  console.log('\n▶ TIER 3 — Extension Sharing Graph\n');
  const adjacency = buildExtensionGraph(grouped);
  printTextGraph(adjacency);

  const graphOutputPath = path.join(__dirname, 'extension_graph.html');
  generateSvgGraph(adjacency, graphOutputPath);
  console.log(`\n✓ Visual graph saved to extension_graph.html`);

  // ── FINAL SUMMARY ──────────────────────────────────────────────────
  console.log('\n╔═══════════════════════════════════════════╗');
  console.log('║          EXECUTION COMPLETE               ║');
  console.log('║  Tier 1: ✓  Tier 2: ✓  Tier 3: ✓        ║');
  console.log(`║  Graph saved: extension_graph.html        ║`);
  console.log('╚═══════════════════════════════════════════╝');
}

main().catch(err => {
  console.error('Fatal error:', err.message);
  process.exit(1);
});
