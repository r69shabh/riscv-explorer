'use strict';

/**
 * Cross-references two sets of normalized extension names.
 * @param {Set<string>} jsonExtensionsNormalized
 * @param {Set<string>} manualExtensionsNormalized
 * @returns {{ matched: Set, jsonOnly: Set, manualOnly: Set }}
 */
function crossReference(jsonExtensionsNormalized, manualExtensionsNormalized) {
  const matched = new Set();
  const jsonOnly = new Set();
  const manualOnly = new Set();

  if (!(jsonExtensionsNormalized instanceof Set) || !(manualExtensionsNormalized instanceof Set)) {
    process.stderr.write('[warn] crossReference called with non-Set arguments — returning empty result\n');
    return { matched, jsonOnly, manualOnly };
  }

  for (const ext of jsonExtensionsNormalized) {
    if (manualExtensionsNormalized.has(ext)) {
      matched.add(ext);
    } else {
      jsonOnly.add(ext);
    }
  }

  for (const ext of manualExtensionsNormalized) {
    if (!jsonExtensionsNormalized.has(ext)) {
      manualOnly.add(ext);
    }
  }

  return { matched, jsonOnly, manualOnly };
}

/**
 * Prints the cross-reference report with box-drawing characters.
 * @param {{ matched: Set, jsonOnly: Set, manualOnly: Set }} result
 */
function printCrossReferenceReport(result) {
  const { matched, jsonOnly, manualOnly } = result;

  const BORDER_TOP = '╔══════════════════════════════════╗';
  const BORDER_BOT = '╚══════════════════════════════════╝';
  const WALL = '║';

  console.log(BORDER_TOP);
  console.log(`${WALL}   Cross-Reference Report         ${WALL}`);
  console.log(BORDER_BOT);

  // Matched
  console.log(`\n✓ Matched (in both sources): ${matched.size} extensions`);
  if (matched.size > 0) {
    const sorted = [...matched].sort();
    printWrappedList(sorted, 70, '  ');
  }

  // JSON only
  console.log(`\n✗ In instr_dict.json only (not in ISA manual): ${jsonOnly.size} extensions`);
  if (jsonOnly.size > 0) {
    const sorted = [...jsonOnly].sort();
    printWrappedList(sorted, 70, '  ');
  }

  // Manual only
  console.log(`\n✗ In ISA manual only (not in instr_dict.json): ${manualOnly.size} extensions`);
  if (manualOnly.size > 0) {
    const sorted = [...manualOnly].sort();
    printWrappedList(sorted, 70, '  ');
  }

  console.log(`\nSummary: ${matched.size} matched | ${jsonOnly.size} in JSON only | ${manualOnly.size} in manual only`);
}

/**
 * Prints a wrapped comma-separated list with a given indent.
 * @param {string[]} items
 * @param {number} maxWidth
 * @param {string} indent
 */
function printWrappedList(items, maxWidth, indent) {
  if (items.length === 0) return;

  let line = indent;
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const separator = i < items.length - 1 ? ', ' : '';
    const candidate = line + item + separator;

    if (candidate.length > maxWidth && line !== indent) {
      console.log(line.trimEnd());
      line = indent + item + separator;
    } else {
      line = candidate;
    }
  }
  if (line !== indent) {
    console.log(line.trimEnd());
  }
}

module.exports = { crossReference, printCrossReferenceReport };
