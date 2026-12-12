// emit.ts — generation of the Kilo-specific shell files for the
// AI-DLC packager. Reads manifest.ts and generates:
//   1. scripts/harness/kilo/agents/*.md — Kilo-native agent definitions
//   2. scripts/harness/kilo/kilo.json — Kilo runtime configuration
//   3. scripts/harness/kilo/command/aidlc.md — Kilo command definition
//
// Called from scripts/package.ts during the build pipeline.

import { readFileSync, writeFileSync, readdirSync, existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { manifest } from "./manifest.js";

interface EmitContext {
  sourceDir: string;
  targetDir: string;
  aidlcDir: string;
  harnessName: string;
}

export function emitAdapter(context: EmitContext): void {
  const { sourceDir, targetDir, aidlcDir } = context;

  emitKiloJson({ targetDir, aidlcDir });
  emitAgents({ sourceDir, targetDir, aidlcDir });
  emitOrchestratorSkill({ targetDir, aidlcDir });
  emitPluginAdapter({ sourceDir, targetDir });
  emitCommand({ sourceDir, targetDir });
}

function emitKiloJson(ctx: { targetDir: string; aidlcDir: string }): void {
  const config = {
    skills: { paths: [".aidlc/skills"] },
    instructions: [".aidlc/onboarding.md", "aidlc/active-memory/**/*.md"],
    default_agent: "aidlc-orchestrator",
    permission: {
      edit: {
        ".aidlc/tools/**": "ask",
        ".aidlc/hooks/**": "ask",
      },
      bash: {
        "aidlc engine *": "allow",
        "rm -r*": "ask",
        "git push *": "ask",
      },
    },
  };

  writeFileSync(join(ctx.targetDir, "kilo.json"), JSON.stringify(config, null, 2) + "\n");
  console.log("  [emit] kilo.json written");
}

function convertSubagentFrontmatter(sourceContent: string): string {
  // Match the full YAML frontmatter block
  const fmMatch = sourceContent.match(/^---\n([\s\S]*?)\n^---\n/m);
  if (!fmMatch) {
    return sourceContent;
  }

  const rawFm = fmMatch[1];

  // Extract fields
  const name = rawFm.match(/^name:\s*(\S+)/m)?.[1] ?? "unknown";
  const displayName = rawFm.match(/^display_name:\s*(.+)/m)?.[1]?.trim() ?? name;

  // Build new frontmatter preserving name/display_name
  const newFm = `---
name: ${name}
display_name: ${displayName}
mode: subagent
permission:
  task: deny
---
`;

  return sourceContent.replace(fmMatch[0], newFm);
}

function emitAgents(ctx: { sourceDir: string; targetDir: string; aidlcDir: string }): void {
  const agentsDir = join(ctx.aidlcDir, "agents");
  const targetAgentsDir = join(ctx.targetDir, "agents");
  if (!existsSync(targetAgentsDir)) {
    mkdirSync(targetAgentsDir, { recursive: true });
  }

  // Copy orchestrator agent from source
  const orchestratorSource = join(ctx.sourceDir, "agents", "aidlc-orchestrator.md");
  if (existsSync(orchestratorSource)) {
    const content = readFileSync(orchestratorSource, "utf-8");
    writeFileSync(join(targetAgentsDir, "aidlc-orchestrator.md"), content);
    console.log("  [emit] agents/aidlc-orchestrator.md written");
  }

  // Convert and copy subagent definitions from .aidlc/agents/
  if (existsSync(agentsDir)) {
    const agentFiles = readdirSync(agentsDir).filter(f => f.endsWith(".md"));
    for (const file of agentFiles) {
      const sourcePath = join(agentsDir, file);
      const content = readFileSync(sourcePath, "utf-8");
      const converted = convertSubagentFrontmatter(content);
      const targetPath = join(targetAgentsDir, file);
      writeFileSync(targetPath, converted);
      console.log(`  [emit] agents/${file} written (subagent)`);
    }
  }
}

function emitOrchestratorSkill(ctx: { targetDir: string; aidlcDir: string }): void {
  const skillSource = join(ctx.aidlcDir, "skills", "aidlc", "SKILL.md");
  if (!existsSync(skillSource)) {
    console.log("  [emit] orchestrator skill not found, skipping");
    return;
  }

  const content = readFileSync(skillSource, "utf-8");

  const adjusted = content
    .replace(/# AI-DLC \(opencode harness\)/, "# AI-DLC (Kilo harness)")
    .replace(/### Harness notes \(opencode\)/, "### Harness notes (Kilo)")
    .replace(/Bare session re-entry on opencode\./g, "Bare session re-entry on Kilo.")
    .replace(/The opencode plugin has/g, "The Kilo plugin has")
    .replace(/native opencode subagents/g, "native Kilo subagents")
    .replace(/`\.opencode\/agents\//g, "`.kilo/agents/")
    .replace(/under `opencode run`/g, "under Kilo CLI");

  const targetSkillDir = join(ctx.targetDir, "skills", "aidlc");
  if (!existsSync(targetSkillDir)) {
    mkdirSync(targetSkillDir, { recursive: true });
  }

  writeFileSync(join(targetSkillDir, "SKILL.md"), adjusted);
  console.log("  [emit] skills/aidlc/SKILL.md written");
}

function emitPluginAdapter(ctx: { sourceDir: string; targetDir: string }): void {
  const pluginSource = join(ctx.sourceDir, "plugin", "aidlc-kilo-adapter.ts");
  if (!existsSync(pluginSource)) {
    console.log("  [emit] plugin adapter not found, skipping");
    return;
  }

  const content = readFileSync(pluginSource, "utf-8");
  const targetPluginDir = join(ctx.targetDir, "plugin");
  if (!existsSync(targetPluginDir)) {
    mkdirSync(targetPluginDir, { recursive: true });
  }

  writeFileSync(join(targetPluginDir, "aidlc-kilo-adapter.ts"), content);
  console.log("  [emit] plugin/aidlc-kilo-adapter.ts written");
}

function emitCommand(ctx: { sourceDir: string; targetDir: string }): void {
  const commandDir = join(ctx.targetDir, "command");
  if (!existsSync(commandDir)) {
    mkdirSync(commandDir, { recursive: true });
  }

  const content = `---
description: >
  AI-DLC. Start, resume, or manage an AI-driven
  development lifecycle. Utilities: --status, --doctor, --stage, --phase,
  --scope, --depth, --test-strategy, --version, --help, plus the intent and
  space verbs. Or describe what you want to build and the agent proposes a
  plan for you to confirm.
agent: aidlc-orchestrator
---
Follow the AI-DLC skill below exactly; it is here whole, so there is nothing
more to load for it. It defines the AI-DLC forwarding loop: you run
\`aidlc engine orchestrate next\` with the arguments below passed through
verbatim, act on the one directive it returns, report the outcome, and repeat
until the engine says done.

$ARGUMENTS

!\`aidlc engine skill-text --harness-dir .aidlc\``;

  writeFileSync(join(commandDir, "aidlc.md"), content);
  console.log("  [emit] command/aidlc.md written");
}