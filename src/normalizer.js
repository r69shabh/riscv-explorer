'use strict';

/**
 * Normalize a JSON extension tag to canonical form.
 * Strips rv_ / rv32_ / rv64_ prefix, lowercases.
 * @param {string} ext - e.g. "rv_zba", "rv64_i", "rv32_zfinx"
 * @returns {string} canonical form, e.g. "zba", "i", "zfinx"
 */
function normalizeJsonExt(ext) {
  if (ext == null || typeof ext !== 'string' || ext.length === 0) return ext;
  return ext.replace(/^rv(?:32|64)?_/, '').toLowerCase();
}

/**
 * Normalize a manual extension name to canonical form.
 * Simply lowercases — manual uses CamelCase/short uppercase forms.
 * @param {string} ext - e.g. "Zba", "Zicsr", "M", "F"
 * @returns {string} canonical form, e.g. "zba", "zicsr", "m", "f"
 */
function normalizeManualExt(ext) {
  if (ext == null || typeof ext !== 'string' || ext.length === 0) return ext;
  return ext.toLowerCase();
}

/**
 * Normalize a set of JSON extension keys.
 * @param {Set<string>} extensions
 * @returns {Set<string>}
 */
function normalizeJsonSet(extensions) {
  const result = new Set();
  if (!extensions || typeof extensions[Symbol.iterator] !== 'function') return result;
  for (const ext of extensions) {
    result.add(normalizeJsonExt(ext));
  }
  return result;
}

/**
 * Normalize a set of manual extension names.
 * @param {Set<string>} extensions
 * @returns {Set<string>}
 */
function normalizeManualSet(extensions) {
  const result = new Set();
  if (!extensions || typeof extensions[Symbol.iterator] !== 'function') return result;
  for (const ext of extensions) {
    result.add(normalizeManualExt(ext));
  }
  return result;
}

module.exports = {
  normalizeJsonExt,
  normalizeManualExt,
  normalizeJsonSet,
  normalizeManualSet,
};
