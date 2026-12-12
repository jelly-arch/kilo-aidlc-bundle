// package.ts — build pipeline for the AI-DLC Kilo harness.
// Generates .kilo/ output from scripts/harness/kilo/ sources.
// Usage: bun scripts/package.ts  (or: npx tsx scripts/package.ts)

import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { emitAdapter } from "./harness/kilo/emit.js";
import { manifest } from "./harness/kilo/manifest.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const PROJECT_ROOT = resolve(__dirname, "..");
const SOURCE_DIR = resolve(PROJECT_ROOT, "scripts", "harness", "kilo");
const AIDLC_DIR = resolve(PROJECT_ROOT, ".aidlc");
const TARGET_DIR = resolve(PROJECT_ROOT, ".kilo");

function build(): void {
  console.log(`[package] Building ${manifest.name} harness...`);
  console.log(`  source:   ${SOURCE_DIR}`);
  console.log(`  target:   ${TARGET_DIR}`);
  console.log(`  .aidlc:   ${AIDLC_DIR}`);

  if (existsSync(TARGET_DIR)) {
    rmSync(TARGET_DIR, { recursive: true, force: true });
  }
  mkdirSync(TARGET_DIR, { recursive: true });

  emitAdapter({
    sourceDir: SOURCE_DIR,
    targetDir: TARGET_DIR,
    aidlcDir: AIDLC_DIR,
    harnessName: manifest.name,
  });

  const manifestPath = resolve(TARGET_DIR, "manifest.json");
  writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + "\n");
  console.log("  manifest.json written");

  console.log(`[package] ${manifest.name} harness build complete.`);
}

build();