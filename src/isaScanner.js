'use strict';

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const ISA_MANUAL_URL = 'https://github.com/riscv/riscv-isa-manual';

/**
 * Clones riscv-isa-manual repo to destDir if not already cloned.
 * @param {string} destDir
 * @returns {string} path to the src/ subdirectory
 */
function fetchIsaManual(destDir) {
  if (!destDir || typeof destDir !== 'string') {
    process.stderr.write('[warn] Invalid destination directory for ISA manual clone.\n');
    return null;
  }

  const srcDir = path.join(destDir, 'src');

  if (fs.existsSync(path.join(destDir, '.git'))) {
    const subdirs = fs.existsSync(srcDir) ? fs.readdirSync(srcDir, { withFileTypes: true }) : [];
    const hasContent = subdirs.some(e => e.isFile() || e.isDirectory());
    if (!hasContent && fs.existsSync(srcDir) && fs.readdirSync(srcDir).length === 0) {
      process.stderr.write('[warn] ISA manual clone exists but src/ directory is empty.\n');
    }
    console.log(`ISA manual already cloned at ${destDir}`);
    return srcDir;
  }

  console.log(`Cloning ISA manual to ${destDir}...`);
  try {
    execSync(`git clone --depth=1 ${ISA_MANUAL_URL} ${destDir}`, {
      stdio: ['pipe', 'pipe', 'pipe'],
      timeout: 120000,
    });
  } catch (err) {
    const stderr = err.stderr ? err.stderr.toString() : '';
    process.stderr.write(`Could not clone ISA manual. Check internet connection.\n`);
    process.stderr.write(`  Error: ${err.message}\n`);
    if (stderr) process.stderr.write(`  ${stderr.trim()}\n`);
    return null;
  }

  if (!fs.existsSync(srcDir)) {
    process.stderr.write('[warn] Cloned successfully but src/ directory not found.\n');
    return null;
  }

  return srcDir;
}

/**
 * Walks all .adoc files recursively.
 * @param {string} dir
 * @returns {string[]} absolute paths to .adoc files
 */
function findAdocFiles(dir) {
  const results = [];
  const visited = new Set();
  walk(dir, visited, results);
  return results;
}

function walk(dir, visited, results) {
  let realPath;
  try {
    realPath = fs.realpathSync(dir);
  } catch {
    return;
  }
  if (visited.has(realPath)) return;
  visited.add(realPath);

  try {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory() || entry.isSymbolicLink()) {
        walk(fullPath, visited, results);
      } else if (entry.isFile() && entry.name.endsWith('.adoc')) {
        results.push(fullPath);
      }
    }
  } catch (err) {
    process.stderr.write(`[warn] Cannot read directory ${dir}: ${err.message}\n`);
  }
}

/**
 * Known multi-letter RISC-V extension names to scan for.
 * These match with word boundaries to avoid false positives.
 */
const MULTI_LETTER_EXTS = [
  'Zba', 'Zbb', 'Zbc', 'Zbs', 'Zicsr', 'Zifencei', 'Zmmul', 'Zfinx',
  'Zfh', 'Zbkb', 'Zbkc', 'Zbkx', 'Zknd', 'Zkne', 'Zknh', 'Zkr',
  'Zks', 'Zkse', 'Ztso', 'Zvl', 'Zve', 'Zvfh',
  'Zdinx', 'Zhinx', 'Zfhmin', 'Zicond', 'Zicntr', 'Zihpm',
  'Zihintntl', 'Zihintpause', 'Zkn', 'Zksed', 'Zksh',
  'Zcb', 'Zcmp', 'Zcmt',
  'Zawrs', 'Zicbom', 'Zicboz', 'Zicbop',
  'Smstateen', 'Sscofpmf', 'Sstc', 'Svinval', 'Svnapot', 'Svpbmt',
  'H', // hypervisor is multi-letter conceptually
];

const SINGLE_LETTER_EXTS = ['M', 'F', 'D', 'Q', 'C', 'V', 'S'];

/**
 * Build regex for multi-letter extensions with word boundaries.
 */
function buildMultiLetterRegex() {
  const pattern = '\\b(' + MULTI_LETTER_EXTS.join('|') + ')\\b';
  return new RegExp(pattern, 'g');
}

/**
 * Build regex for single-letter extensions — only match in headings/lists.
 * These are more conservative to avoid false positives from English words.
 */
function buildSingleLetterHeadingRegex() {
  return /^={1,6}\s+(?:"([MFDQCVS])"\s+|`([MFDQCVS])`\s+|[\[\(]([MFDQCVS])[\]\)]\s+|\**([MFDQCVS])\b)/gm;
}

/**
 * Also match single-letter extensions in definition-style patterns common in .adoc.
 * e.g. "|M | Integer Multiplication", "*M* - Multiplication", "`M` extension"
 */
function buildSingleLetterDefRegex() {
  return /\b[|*`\[](M|F|D|Q|C|V|S)[|*`\]],\s*(M|F|D|Q|C|V|S)?[|*`\]]?/g;
}

/**
 * Single-letter extensions near "extension" or "standard" context words.
 */
function buildSingleLetterContextRegex() {
  return /([MFDQCVS])\s*(?:extension|standard|isa)/gi;
}

/**
 * Extract extension names from filenames.
 * e.g. "zba.adoc" → "zba", "m-st-ext.adoc" → scan for "m"
 * @param {string} filename
 * @returns {string[]}
 */
function extractFromFilename(filename) {
  const base = path.basename(filename, '.adoc').toLowerCase();
  const results = [];

  // Check if base matches a known multi-letter extension (case-insensitive)
  for (const ext of MULTI_LETTER_EXTS) {
    if (ext.toLowerCase() === base) {
      results.push(ext.toLowerCase());
      break;
    }
  }

  // Also check for Z-prefix patterns in hyphenated names
  const zMatch = base.match(/\bz[-]?(\w+)/gi);
  if (zMatch) {
    for (const m of zMatch) {
      const name = m.replace('-', '').toLowerCase();
      if (name.length > 1 && name.startsWith('z')) {
        results.push(name);
      }
    }
  }

  // Check standalone single-letter in filename
  for (const ext of SINGLE_LETTER_EXTS) {
    const lower = ext.toLowerCase();
    if (base === lower || base.split('-').includes(lower)) {
      results.push(lower);
    }
  }

  return results;
}

/**
 * Walks all .adoc files in srcDir recursively.
 * Extracts and normalizes extension names.
 * @param {string} srcDir
 * @returns {Set<string>} normalized extension names (lowercase)
 */
function extractExtensionsFromManual(srcDir) {
  const extensions = new Set();

  if (!srcDir || !fs.existsSync(srcDir)) {
    process.stderr.write('[warn] ISA manual src/ directory not found. Proceeding with empty extension set.\n');
    return extensions;
  }

  const adocFiles = findAdocFiles(srcDir);
  if (adocFiles.length === 0) {
    process.stderr.write('[warn] No .adoc files found in ISA manual src/ directory.\n');
    return extensions;
  }

  console.log(`Scanning ${adocFiles.length} .adoc files...`);

  const multiLetterRegex = buildMultiLetterRegex();
  const headingRegex = buildSingleLetterHeadingRegex();
  const defRegex = buildSingleLetterDefRegex();
  const contextRegex = buildSingleLetterContextRegex();

  for (const filePath of adocFiles) {
    // Extract from filename
    for (const ext of extractFromFilename(filePath)) {
      extensions.add(ext.toLowerCase());
    }

    try {
      const content = fs.readFileSync(filePath, 'utf-8');

      // Multi-letter extensions with word boundaries
      let match;
      while ((match = multiLetterRegex.exec(content)) !== null) {
        extensions.add(match[1].toLowerCase());
      }

      // Single-letter extensions in headings
      let hMatch;
      while ((hMatch = headingRegex.exec(content)) !== null) {
        const ext = hMatch[1] || hMatch[2] || hMatch[3] || hMatch[4];
        if (ext) extensions.add(ext.toLowerCase());
      }

      // Single-letter extensions in definition/table patterns
      let dMatch;
      while ((dMatch = defRegex.exec(content)) !== null) {
        const ext = dMatch[1] || dMatch[2];
        if (ext) extensions.add(ext.toLowerCase());
      }

      // Single-letter extensions in context with "extension" etc.
      let cMatch;
      while ((cMatch = contextRegex.exec(content)) !== null) {
        extensions.add(cMatch[1].toLowerCase());
      }
    } catch (err) {
      process.stderr.write(`[warn] Cannot read ${filePath}: ${err.message}\n`);
    }
  }

  return extensions;
}

module.exports = { fetchIsaManual, extractExtensionsFromManual };
