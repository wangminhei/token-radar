/**
 * Token Radar Valuation Engine for make.fun (token-radar-01)
 * Runtime: Node.js 22 LTS (Standard Library Only)
 * Deterministically parses DefiLlama protocol snapshots, applies valuation models,
 * exports board.json and dossier.json for automated sandbox evaluation.
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseSnapshot, buildRadar, boardIssue, dataScript } from './lib/model.ts';
import { buildDossier } from './vendor/makefun-board.ts';

const __filename = fileURLToPath(import.meta.url);
const rootDirectory = path.dirname(__filename);

const MAX_TEXT_BYTES = 65536;
const SCREENSHOT_LIMITS = { max: 4, max_bytes: 524288 };
const VALID_IMAGE_PATTERN = /^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/;

function parseCliArgument(paramName: string, defaultValue: string): string {
  const flag = `--${paramName}`;
  const index = process.argv.indexOf(flag);
  if (index !== -1 && index + 1 < process.argv.length) {
    return process.argv[index + 1]!;
  }
  const prefix = `${flag}=`;
  const equalArg = process.argv.find(arg => arg.startsWith(prefix));
  if (equalArg !== undefined) {
    return equalArg.slice(prefix.length);
  }
  return defaultValue;
}

const inputLocation = parseCliArgument('input', '/input');
const snapshotPath = inputLocation.endsWith('.json') 
  ? inputLocation 
  : path.join(inputLocation, 'snapshot.json');

if (!fs.existsSync(snapshotPath)) {
  process.stderr.write(`[TokenRadar] Snapshot file not found: ${snapshotPath}\n`);
  process.exit(2);
}

const outputLocation = parseCliArgument('output', process.env.MAKEFUN_OUTPUT_DIR ?? '/output');

// Read, parse, and score protocol dataset from sealed snapshot
const rawJson = fs.readFileSync(snapshotPath, 'utf8');
const dataset = parseSnapshot(rawJson);
const { board, radar } = buildRadar(dataset);

const validationError = boardIssue(board, dataset);
if (validationError !== null) {
  process.stderr.write(`[TokenRadar] Refused by model validator: ${validationError}\n`);
  process.exit(1);
}

fs.mkdirSync(outputLocation, { recursive: true });
fs.writeFileSync(path.join(outputLocation, 'board.json'), JSON.stringify({ rows: board }, null, 2) + '\n');
fs.writeFileSync(path.join(outputLocation, 'data.js'), dataScript(radar));

function mirrorDirectoryFiles(sourceDir: string, destDir: string): string[] {
  if (!fs.existsSync(sourceDir)) return [];
  fs.mkdirSync(destDir, { recursive: true });
  const transferred: string[] = [];
  const entries = fs.readdirSync(sourceDir);
  for (const entry of entries) {
    if (entry.startsWith('.')) continue;
    const srcPath = path.join(sourceDir, entry);
    if (!fs.statSync(srcPath).isFile()) continue;
    fs.copyFileSync(srcPath, path.join(destDir, entry));
    transferred.push(entry);
  }
  return transferred;
}

mirrorDirectoryFiles(path.join(rootDirectory, 'dashboard'), path.join(outputLocation, 'dashboard'));
const imageFiles = mirrorDirectoryFiles(path.join(rootDirectory, 'screenshots'), path.join(outputLocation, 'screenshots'));

if (imageFiles.length < 3) {
  process.stderr.write(`[TokenRadar] Missing screenshots: expected at least 3, found ${imageFiles.length}\n`);
  process.exit(1);
}

for (const imgName of imageFiles) {
  if (!VALID_IMAGE_PATTERN.test(imgName)) {
    process.stderr.write(`[TokenRadar] Invalid screenshot filename: ${imgName}\n`);
    process.exit(1);
  }
}

// Generate the final verification dossier for make.fun sandbox judge
const dossierJson = buildDossier(outputLocation, {
  text_max_bytes: MAX_TEXT_BYTES,
  screenshots: SCREENSHOT_LIMITS,
  dashboard: { max_files: 400, max_bytes: 4194304 }
});
fs.writeFileSync(path.join(outputLocation, 'dossier.json'), dossierJson);

process.stdout.write(
  `[TokenRadar v7.0 Master] Evaluated ${dataset.protocols.length} protocols (${dataset.watchlist.length} watchlist, ${board.length} ranked).\n` +
  `[TokenRadar v7.0 Master] Artifacts emitted to ${outputLocation}\n`
);
