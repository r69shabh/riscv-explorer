'use strict';

const fs = require('fs');

/**
 * Builds a graph where nodes are extensions and edges mean they share ≥1 instruction.
 * @param {Object} grouped - { "extension_tag": ["mnemonic1", ...] }
 * @returns {Map<string, Set<string>>} adjacency map
 */
function buildExtensionGraph(grouped) {
  if (!grouped || typeof grouped !== 'object') return new Map();

  // Build inverse map: mnemonic → set of extensions
  const mnemonicToExts = new Map();
  for (const [ext, mnemonics] of Object.entries(grouped)) {
    for (const mnemonic of mnemonics) {
      if (!mnemonicToExts.has(mnemonic)) {
        mnemonicToExts.set(mnemonic, new Set());
      }
      mnemonicToExts.get(mnemonic).add(ext);
    }
  }

  // Build adjacency: for each mnemonic with >1 extension, add all pairs as edges
  const adjacency = new Map();
  for (const [, exts] of mnemonicToExts) {
    if (exts.size <= 1) continue;
    const extArr = [...exts];
    for (let i = 0; i < extArr.length; i++) {
      for (let j = i + 1; j < extArr.length; j++) {
        addEdge(adjacency, extArr[i], extArr[j]);
      }
    }
  }

  return adjacency;
}

/**
 * Adds an undirected edge between two nodes.
 */
function addEdge(adjacency, a, b) {
  if (!adjacency.has(a)) adjacency.set(a, new Set());
  if (!adjacency.has(b)) adjacency.set(b, new Set());
  adjacency.get(a).add(b);
  adjacency.get(b).add(a);
}

/**
 * Prints ASCII graph to stdout showing connected extensions.
 * @param {Map<string, Set<string>>} adjacency
 */
function printTextGraph(adjacency) {
  console.log('╔══════════════════════════════════╗');
  console.log('║   Extension Sharing Graph        ║');
  console.log('║   (connected = share ≥1 instr)   ║');
  console.log('╚══════════════════════════════════╝\n');

  if (adjacency.size === 0) {
    console.log('  (no connections — all extensions are isolated)\n');
    return;
  }

  // Collect unique edges
  const edges = [];
  const seen = new Set();
  for (const [node, neighbors] of adjacency) {
    for (const neighbor of neighbors) {
      const key = [node, neighbor].sort().join('|');
      if (!seen.has(key)) {
        seen.add(key);
        edges.push([node, neighbor]);
      }
    }
  }

  edges.sort((a, b) => a[0].localeCompare(b[0]) || a[1].localeCompare(b[1]));

  if (edges.length === 0) {
    console.log('  (no edges between extensions)\n');
    return;
  }

  const maxLen = Math.max(...edges.map(([a, b]) => Math.max(a.length, b.length)));

  for (const [a, b] of edges) {
    const line = `${a.padStart(maxLen)} ─── ${b}`;
    console.log(line);
  }

  console.log(`\n  ${edges.length} connection${edges.length === 1 ? '' : 's'} between extensions`);
}

/**
 * BONUS: Generates an HTML file with inline SVG visualization.
 * Nodes are circles arranged in a circular layout.
 * @param {Map<string, Set<string>>} adjacency
 * @param {string} outputPath
 */
function generateSvgGraph(adjacency, outputPath) {
  const nodes = new Set();
  const edges = [];
  const seenEdge = new Set();

  for (const [node, neighbors] of adjacency) {
    nodes.add(node);
    for (const neighbor of neighbors) {
      const key = [node, neighbor].sort().join('|');
      if (!seenEdge.has(key)) {
        seenEdge.add(key);
        edges.push([node, neighbor]);
      }
    }
  }

  // Also include isolated nodes that appear in adjacency or as keys
  if (nodes.size === 0) {
    const html = wrapSvgHtml('<p>No connections — all extensions are isolated.</p>', 'RISC-V Extension Graph');
    fs.writeFileSync(outputPath, html, 'utf-8');
    return;
  }

  const nodeArray = [...nodes].sort();
  const n = nodeArray.length;
  const cx = 400;
  const cy = 400;
  const radius = 280;

  const nodeIndex = new Map();
  nodeArray.forEach((name, i) => nodeIndex.set(name, i));

  // Positions
  const positions = nodeArray.map((_, i) => {
    const angle = (2 * Math.PI * i) / n - Math.PI / 2;
    return {
      x: cx + radius * Math.cos(angle),
      y: cy + radius * Math.sin(angle),
    };
  });

  // Assign colors from a palette
  const colors = [
    '#4ecdc4', '#ff6b6b', '#45b7d1', '#96ceb4', '#ffeaa7',
    '#dfe6e9', '#a29bfe', '#fd79a8', '#00cec9', '#e17055',
    '#6c5ce7', '#00b894', '#fdcb6e', '#d63031', '#0984e3',
    '#e84393', '#636e72', '#fab1a0', '#74b9ff', '#55efc4',
  ];

  let svgEdges = '';
  for (const [a, b] of edges) {
    const ai = nodeIndex.get(a);
    const bi = nodeIndex.get(b);
    if (ai === undefined || bi === undefined) continue;
    const pa = positions[ai];
    const pb = positions[bi];
    svgEdges += `  <line x1="${pa.x}" y1="${pa.y}" x2="${pb.x}" y2="${pb.y}" stroke="#b2bec3" stroke-width="1.5" opacity="0.7"/>\n`;
  }

  let svgNodes = '';
  for (let i = 0; i < nodeArray.length; i++) {
    const name = nodeArray[i];
    const pos = positions[i];
    const color = colors[i % colors.length];
    const displayName = name.length > 8 ? name.substring(0, 7) + '…' : name;

    svgNodes += `  <circle cx="${pos.x}" cy="${pos.y}" r="22" fill="${color}" stroke="#2d3436" stroke-width="2"/>\n`;
    svgNodes += `  <text x="${pos.x}" y="${pos.y}" text-anchor="middle" dy="0.35em" font-size="10" font-family="monospace" fill="#2d3436" font-weight="bold">${escapeXml(displayName)}</text>\n`;
  }

  const svgContent = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 800" width="800" height="800">
  <rect width="800" height="800" fill="#f5f6fa"/>
  <text x="400" y="30" text-anchor="middle" font-size="18" font-family="sans-serif" fill="#2d3436" font-weight="bold">RISC-V Extension Sharing Graph</text>
  <text x="400" y="52" text-anchor="middle" font-size="12" font-family="sans-serif" fill="#636e72">Edges indicate shared instructions between extensions</text>
${svgEdges}\n${svgNodes}</svg>`;

  const html = wrapSvgHtml(svgContent, 'RISC-V Extension Graph');
  fs.writeFileSync(outputPath, html, 'utf-8');
}

function wrapSvgHtml(svgContent, title) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeXml(title)}</title>
  <style>
    body { margin: 0; display: flex; justify-content: center; align-items: center; min-height: 100vh; background: #f5f6fa; font-family: sans-serif; }
    .container { text-align: center; }
    svg { max-width: 100%; height: auto; }
  </style>
</head>
<body>
  <div class="container">
    ${svgContent}
  </div>
</body>
</html>`;
}

function escapeXml(str) {
  if (str == null) return '';
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
}

module.exports = { buildExtensionGraph, printTextGraph, generateSvgGraph };
