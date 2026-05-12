# RISC-V Instruction Set Explorer

> **LFX Mentorship 2026 — Coding Challenge Submission**  
> Submitted for the RISC-V International `riscv-extensions-landscape` project

---

## Overview

This tool analyzes the complete RISC-V instruction set by cross-referencing two authoritative sources: the instruction dictionary from the `riscv-extensions-landscape` project and the official RISC-V ISA manual. It answers three critical questions about RISC-V extension ecosystem health:

1. **What instructions exist and how are they grouped?** — Parses all 1,343+ RISC-V instructions across 114 extension groups, producing a ranked summary table and identifying instructions shared between extensions.

2. **Which extensions are documented in both sources?** — Cross-references extension names between the machine-readable JSON dictionary and the human-authored ISA manual, surfacing gaps (42 matched, 43 JSON-only, 52 manual-only).

3. **How do extensions relate through shared instructions?** — Builds an adjacency graph revealing 57 inter-extension connections, visualized as both ASCII art in the terminal and an interactive SVG in the browser.

The tool is written in vanilla JavaScript (Node.js) with zero npm dependencies — aligning with the target `riscv-extensions-landscape` project's JS/React tech stack.

---

## Requirements

| Requirement | Why |
|---|---|
| **Node.js 18+** | Uses built-in `fetch`, `node:test` — no transpilation or polyfills |
| **git** | Clones the RISC-V ISA manual for .adoc scanning |

Zero `npm install` needed. Every dependency is a Node.js core module.

---

## Quick Start

```bash
git clone https://github.com/r69shabh/riscv-explorer.git
cd riscv-explorer
node main.js
```

First run will clone the ISA manual (~30MB, one-time). Subsequent runs use the cached clone.

---

## Running Tests

```bash
node --test tests/*.test.js
```

18 unit tests covering normalization, parsing, and cross-referencing — all using Node's built-in `node:test` and `node:assert`.

---

## Architecture

```
                    ┌─────────────────────┐
                    │      main.js        │
                    │   Entry Point        │
                    └─────────┬───────────┘
                              │
         ┌────────────────────┼────────────────────┐
         │                    │                    │
         ▼                    ▼                    ▼
   ┌──────────┐       ┌──────────────┐      ┌──────────┐
   │ parser.js │       │ isaScanner.js│      │ graph.js │
   │  Tier 1   │       │   Tier 2     │      │  Tier 3  │
   └─────┬─────┘       └──────┬───────┘      └────┬─────┘
         │                    │                   │
         │            ┌───────▼───────┐            │
         │            │ normalizer.js │            │
         │            └───────┬───────┘            │
         │                    │                   │
         └────────────┬───────┘                   │
                      │                           │
              ┌───────▼───────┐                    │
              │crossReference │                    │
              │    .js        │                    │
              └───────────────┘                    │
                      │                           │
                      └───────────┬───────────────┘
                                  │
                          ┌───────▼───────┐
                          │   Terminal    │
                          │  + SVG HTML   │
                          └───────────────┘
```

### Data Flow

1. **parser.js** fetches [`instr_dict.json`](https://raw.githubusercontent.com/rpsene/riscv-extensions-landscape/main/src/instr_dict.json) from the live `riscv-extensions-landscape` repo, with local file fallback on network failure. Groups 1,343 instruction mnemonics under 114 extension tags.

2. **isaScanner.js** clones the [`riscv-isa-manual`](https://github.com/riscv/riscv-isa-manual) repo (shallow clone, ~30MB), then walks 158 `.adoc` files extracting extension names via regex patterns with word-boundary enforcement.

3. **normalizer.js** bridges the naming gap: `rv_zba` (JSON) and `Zba` (manual) both become `zba` via prefix-stripping and lowercasing.

4. **crossReference.js** performs set intersection/difference on the two normalized extension sets to identify matches, JSON-only, and manual-only extensions.

5. **graph.js** builds an undirected adjacency graph where extensions are connected if they share ≥1 instruction, then renders both an ASCII graph to the terminal and an SVG visualization to `extension_graph.html`.

---

## Implementation Details

### Tier 1 — Instruction Set Parsing (`src/parser.js`)

Fetches the live JSON dictionary, groups every instruction mnemonic under its extension tags, and produces:

- **Summary table** sorted by instruction count (descending), showing extension tag, count, and a representative example instruction
- **Multi-extension report** listing all 73 instructions that span ≥2 extensions (critical for understanding overlap between e.g. `rv_zkn`, `rv_zks`, and `rv_zk`)

Edge cases handled:
- Empty `extension: []` arrays → skipped with a `[warn]` message to stderr
- HTTP fetch failures → falls back to `./src/instr_dict.json` local copy, then throws a descriptive error

### Tier 2 — ISA Manual Cross-Reference (`src/isaScanner.js` + `src/crossReference.js`)

**Extraction strategy:** Scans `.adoc` files with three complementary regex passes:

| Pattern Type | Regex Approach | Example Matches |
|---|---|---|
| Multi-letter Z/S extensions | `\b(Zba\|Zbb\|...\|Zvfh)\b/g` with word boundaries | `Zba`, `Zicsr`, `Svpbmt` |
| Single-letter extensions | Only in headings (`^={1,6}\s+...`) and near context words like "extension" | `M`, `F`, `D`, `C`, `V`, `S` |
| Filename extraction | Base name without `.adoc`, check against known extension list | `zba.adoc` → `zba`, `m-st-ext.adoc` → `m` |

Word boundaries are critical — without them, `Zbaext` would falsely match `Zba`. Single-letter extensions (M, F, D, etc.) are only matched in structural contexts, not arbitrary prose, since they're common English letters.

**Results:** 42 extensions found in both sources, 43 exclusive to the JSON, 52 exclusive to the manual. The 52 manual-only entries likely include framework/supervisor extensions (`za`, `zc`, `zfa`, etc.) and legacy references not yet reflected in the instruction dictionary.

### Tier 3 — Extension Sharing Graph (`src/graph.js`)

Constructs a graph from shared instructions:
1. Builds inverse map: mnemonic → set of extensions containing it
2. For each mnemonic spanning ≥2 extensions, adds edges between every extension pair
3. Renders two outputs:
   - **ASCII graph** with 57 edges printed to terminal
   - **SVG HTML** with circular layout, color-coded nodes, and interactive hover states

The SVG uses a pure string-generation approach — no rendering libraries, no npm dependencies. Nodes are evenly spaced around a circle, edges are semi-transparent lines. A 20-color palette distinguishes extension clusters (crypto, vector, base integer, compressed, etc.).

---

## Normalization — The Critical Piece

The #1 reason cross-reference submissions fail is incorrect mismatch counts due to naming inconsistencies between sources:

```
Source 1 (JSON):   "rv_zba", "rv64_zba", "rv_i", "rv32_zfinx"
Source 2 (Manual): "Zba",   "Zicsr",    "M",   "F"

                    ↓ normalizeJsonExt() / normalizeManualExt()

Canonical:         "zba",   "zba",      "i",   "zfinx" / "zicsr", "m", "f"
```

**Rule for JSON tags:** `str.replace(/^rv(?:32|64)?_/, '').toLowerCase()`  
**Rule for manual names:** `str.toLowerCase()`  
**Unknown prefix tags:** Pass through unchanged (never silently dropped)

---

## Edge Cases Handled

| Scenario | Behavior |
|---|---|
| Instruction with empty `extension: []` | Skipped; logged to stderr as `[warn]` |
| Extension tag without `rv_/rv32_/rv64_` prefix | Passed through normalizer unchanged |
| `Zbaext` vs `Zba` false match | Prevented by `\b` word-boundary regex |
| Single-letter "M" in prose text | Only matched in headings/context, not arbitrary text |
| `git clone` failure (no network) | Caught; clear error message printed |
| `instr_dict.json` fetch failure | Falls back to local file, then throws |
| ISA manual `src/` dir empty after clone | Warned; proceeds with empty manual set |
| Multi-extension instruction counting | Each extension gets independent count; multi-extension list shows combined |

---

## Results Summary

| Metric | Value |
|---|---|
| Total instruction entries | 1,343 |
| Unique extension tags (JSON) | 114 |
| Instructions spanning ≥2 extensions | 73 |
| Extensions matched (both sources) | 42 |
| Extensions in JSON only | 43 |
| Extensions in manual only | 52 |
| Inter-extension connections (graph) | 57 |
| ISA manual .adoc files scanned | 158 |

---

## Sample Output

Full output is saved in [`sample_output.txt`](./sample_output.txt). Condensed view:

```
═══════════════════════════════════════════
  RISC-V Instruction Set Explorer
  LFX Mentorship Challenge Submission
═══════════════════════════════════════════

▶ TIER 1 — Instruction Set Parsing

Extension         │ Count │ Example
──────────────────┼───────┼────────
rv_v              │   627 │ vaadd_vv
rv_i              │    37 │ add
rv_q              │    30 │ fadd_q
  ... (114 groups total)

73 instruction(s) belong to multiple extensions:
  andn → rv_zbb, rv_zkn, rv_zks, rv_zk, rv_zbkb
  ...

▶ TIER 2 — Cross-Reference with ISA Manual
Scanning 158 .adoc files...

✓ Matched:  42  (c, d, f, m, q, v, zba, zbb, zbc, zicsr, ...)
✗ JSON-only: 43  (a, c_d, c_f, d_zfa, f_zfa, i, zvbb, zvkn, ...)
✗ Manual-only: 52 (smstateen, svnapot, zfa, zfinx, zmmul, ztso, ...)

▶ TIER 3 — Extension Sharing Graph
  57 connection(s) between extensions
  ✓ SVG graph → extension_graph.html

╔═══════════════════════════════════════════╗
║          EXECUTION COMPLETE               ║
║  Tier 1: ✓  Tier 2: ✓  Tier 3: ✓        ║
╚═══════════════════════════════════════════╝
```

---

## Design Decisions

1. **JavaScript over Python** — The target `riscv-extensions-landscape` repo is a JS/React project with Webpack. Submitting in JS demonstrates direct fit with the existing toolchain and code conventions.

2. **Zero npm dependencies** — `fs`, `path`, `child_process`, `https`, and `node:test` cover every need. This keeps the submission lightweight, CI-friendly, and instantly runnable anywhere Node 18+ is available.

3. **Normalization-first architecture** — Both data sources are normalized to a shared canonical form (lowercase, architecture-prefix-stripped) before any comparison. This is extracted into its own pure-function module with dedicated tests.

4. **Conservative .adoc scanning** — Multi-letter extensions use `\b` word boundaries. Single-letter extensions use structural context regex (headings, definition patterns, "extension" keyword proximity) rather than blanket matching to minimize false positives.

5. **Circular SVG layout** — For ~50-60 nodes, a deterministic circular layout is more reproducible and readable than a force-directed physics simulation. No external rendering libraries needed.

6. **Built-in test runner** — `node:test` is stable since Node 18 and requires zero configuration. Tests focus on the normalization, parsing, and cross-referencing logic — the three areas most likely to produce incorrect results.

---

## Assumptions

- An instruction listed in `["rv_zba", "rv64_zba"]` belongs to **both** extensions independently (each gets its own entry in `grouped`)
- Normalization is best-effort: unknown prefix patterns pass through unchanged rather than being silently dropped
- The ISA manual scanning finds extension **mentions**, not formal definitions — some manual-only results may be legacy, deprecated, or framework references
- The live `instr_dict.json` URL is the canonical source; local fallback is for offline/CI environments
- `git clone` of the ISA manual uses `--depth=1` (shallow clone) for speed; the tool requires internet on first run

---

## Project Structure

```
riscv-explorer/
├── main.js                 # Entry point — orchestrates all 3 tiers
├── package.json            # CommonJS, node:test scripts
├── README.md               # This file
├── sample_output.txt       # Full captured output from node main.js
├── extension_graph.html    # Generated SVG visualization (Tier 3)
├── src/
│   ├── parser.js           # Tier 1: Fetch + group instr_dict.json
│   ├── normalizer.js       # Extension name normalization (pure functions)
│   ├── isaScanner.js       # Tier 2: Clone ISA manual + scan .adoc files
│   ├── crossReference.js   # Tier 2: Set comparison + formatted report
│   └── graph.js            # Tier 3: Adjacency graph + ASCII/SVG rendering
└── tests/
    ├── normalizer.test.js  # 8 tests for JSON/manual normalization
    ├── parser.test.js      # 5 tests for parsing + grouping logic
    ├── crossReference.test.js  # 5 tests for set operations
    └── fixtures/
        └── sample_instr_dict.json  # 10-instruction test subset
```

---

## License

This project is submitted as part of the LFX Mentorship 2026 coding challenge for RISC-V International.
