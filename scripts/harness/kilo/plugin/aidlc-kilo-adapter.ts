// aidlc-kilo-adapter.ts — the Kilo hook shim (AUTHORED shell file; the
// aidlc-*.ts hook bodies in <project>/.aidlc/hooks/ are PACKAGED core,
// byte-shared with the OpenCode harness).
//
// Kilo has no settings.json/hooks.json hook registry; its extension seam is
// the server PLUGIN API. This plugin maps Kilo's native hook signatures onto
// the shared core hook bodies, each run as a bun subprocess fed the
// ClaudeCodeHookInput JSON shape the core hooks parse.
//
// Known degradations vs Claude Code (documented in onboarding):
//   - session-start's additionalContext has no injection channel; the hook
//     still runs for its side effects (session->intent stamp, state checks).
//   - There is no session-end moment; SESSION_ENDED is not emitted.
//   - session.idle is advisory; Kilo exposes it as an event, not a prompt gate.
//   - tool.execute.before carries no active-agent field; reviewer identity is
//     correlated from chat.message.agent by session.

import type { Plugin } from "@kilocode/plugin";
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { findAidlcCommand, windowsScriptLaunch } from "../../.aidlc/tools/aidlc-executable-path.ts";

const PROJECTED_INVOKE = "aidlc";
const TRUSTED_NAMESPACE = "engine";
const PROJECTED_TRUSTED_NAMESPACE = TRUSTED_NAMESPACE.startsWith("{{")
  ? "engine"
  : TRUSTED_NAMESPACE;
const DEFAULT_AIDLC_COMMAND = PROJECTED_INVOKE.startsWith("{{")
  ? ["node", ".aidlc/tools/aidlc.ts", PROJECTED_TRUSTED_NAMESPACE]
  : [...PROJECTED_INVOKE.trim().split(/\s+/), PROJECTED_TRUSTED_NAMESPACE];

type EngineErrorToast = {
  title?: string;
  message: string;
  variant: "info" | "success" | "warning" | "error";
  duration?: number;
};

type ChatPart = { id?: string; type?: string; text?: string; synthetic?: boolean; ignored?: boolean };

function runCoreHook(
  hookFile: string,
  input: Record<string, unknown>,
  cwd: string,
  aidlcCommand: readonly string[],
  platform: NodeJS.Platform,
): Promise<{ stdout: string; stderr: string; code: number }> {
  return new Promise((resolve) => {
    const hook = hookFile.replace(/^aidlc-/, "").replace(/\.ts$/, "");
    const env = {
      ...process.env,
      AIDLC_PROJECT_DIR: cwd,
      CLAUDE_PROJECT_DIR: cwd,
      AIDLC_HARNESS_DIR: ".aidlc",
      AIDLC_HARNESS_NAME: "kilo",
    };
    const [bin, ...prefix] = aidlcCommand;
    if (!bin) return resolve({ stdout: "", stderr: "AI-DLC executable command is empty", code: 127 });
    const viaCmd = windowsScriptLaunch(bin, [...prefix, "hook", hook], platform, env);
    if (viaCmd === "refused") return resolve({ stdout: "", stderr: "AI-DLC executable could not be safely launched by the Windows command shim", code: 126 });
    try {
      const child = viaCmd
        ? spawn(viaCmd.file, viaCmd.args, {
            cwd,
            stdio: ["pipe", "pipe", "pipe"],
            env: { ...env, ...viaCmd.env },
            windowsVerbatimArguments: true,
          })
        : spawn(bin, [...prefix, "hook", hook, "--project-dir", cwd], { cwd, stdio: ["pipe", "pipe", "pipe"], env });
      let out = "";
      let err = "";
      child.stdout.on("data", (d: Buffer) => {
        out += d.toString();
      });
      child.stderr.on("data", (d: Buffer) => {
        err += d.toString();
      });
      child.on("error", (error) => resolve({ stdout: out, stderr: `${err}${err ? "\\n" : ""}${error.message}`, code: 127 }));
      child.on("close", (code: number | null) =>
        resolve({ stdout: out, stderr: err, code: code ?? 1 })
      );
      child.stdin.on("error", () => {});
      child.stdin.write(JSON.stringify(input));
      child.stdin.end();
    } catch (error) {
      resolve({ stdout: "", stderr: error instanceof Error ? error.message : String(error), code: 127 });
    }
  });
}

const AIDLC_ENTRYPOINT = /^\.aidlc\/(tools|hooks)\/([A-Za-z0-9][A-Za-z0-9._-]*\.ts)$/;

const shippedAidlcEntrypoints: ReadonlySet<string> = new Set<string>([
  "hooks/aidlc-continue-workflow.ts",
  "hooks/aidlc-deliver-stage-rules.ts",
  "hooks/aidlc-fold-usage.ts",
  "hooks/aidlc-log-subagent.ts",
  "hooks/aidlc-plan-approval-guard.ts",
  "hooks/aidlc-rebuild-stage-graph.ts",
  "hooks/aidlc-record-human-turn.ts",
  "hooks/aidlc-review-freeze.ts",
  "hooks/aidlc-reviewer-scope.ts",
  "hooks/aidlc-run-sensors.ts",
  "hooks/aidlc-session-end.ts",
  "hooks/aidlc-session-start.ts",
  "hooks/aidlc-state-transition-guard.ts",
  "hooks/aidlc-statusline.ts",
  "hooks/aidlc-sync-workflow-state.ts",
  "hooks/aidlc-validate-state.ts",
  "hooks/aidlc-write-audit-log.ts",
  "hooks/review-freeze-command.ts",
  "hooks/runtime-integrity.ts",
  "hooks/system-install.ts",
  "tools/aidlc-archive.ts",
  "tools/aidlc-artifact-resolution.ts",
  "tools/aidlc-artifact-vocabulary.ts",
  "tools/aidlc-attest.ts",
  "tools/aidlc-audit.ts",
  "tools/aidlc-before-pick.ts",
  "tools/aidlc-bolt.ts",
  "tools/aidlc-brought-files.ts",
  "tools/aidlc-channel.ts",
  "tools/aidlc-claude-own-command.ts",
  "tools/aidlc-claude-turn-origin.ts",
  "tools/aidlc-claude-turn-pending.ts",
  "tools/aidlc-color.ts",
  "tools/aidlc-command.ts",
  "tools/aidlc-completions.ts",
  "tools/aidlc-config-diagnostics.ts",
  "tools/aidlc-construction-checkpoints.ts",
  "tools/aidlc-directive.ts",
  "tools/aidlc-distribution.ts",
  "tools/aidlc-doctor-bundle.ts",
  "tools/aidlc-doctor.ts",
  "tools/aidlc-documentkb-schema.ts",
  "tools/aidlc-executable-path.ts",
  "tools/aidlc-folder-depth.ts",
  "tools/aidlc-git-name.ts",
  "tools/aidlc-git.ts",
  "tools/aidlc-gitignore.ts",
  "tools/aidlc-graph.ts",
  "tools/aidlc-guard-fences.ts",
  "tools/aidlc-guard-operation.ts",
  "tools/aidlc-guard-switch.ts",
  "tools/aidlc-hook-front-gate.ts",
  "tools/aidlc-hook-trace.ts",
  "tools/aidlc-includes.ts",
  "tools/aidlc-init.ts",
  "tools/aidlc-inline-context.ts",
  "tools/aidlc-install-paths.ts",
  "tools/aidlc-jump.ts",
  "tools/aidlc-kiro-chat-record.ts",
  "tools/aidlc-kiro-hooks-off.ts",
  "tools/aidlc-kiro-ide-terminal.ts",
  "tools/aidlc-kiro-ide-workflows.ts",
  "tools/aidlc-kiro-review-copy.ts",
  "tools/aidlc-kiro-session.ts",
  "tools/aidlc-knowledge.ts",
  "tools/aidlc-launcher-voucher.ts",
  "tools/aidlc-learned-date.ts",
  "tools/aidlc-learnings.ts",
  "tools/aidlc-lib.ts",
  "tools/aidlc-lifecycle.ts",
  "tools/aidlc-lock-line.ts",
  "tools/aidlc-locks.ts",
  "tools/aidlc-log.ts",
  "tools/aidlc-machine-config.ts",
  "tools/aidlc-markdown.ts",
  "tools/aidlc-message-store.ts",
  "tools/aidlc-metrics.ts",
  "tools/aidlc-model-policy.ts",
  "tools/aidlc-native-launcher.ts",
  "tools/aidlc-new-chat.ts",
  "tools/aidlc-ooxml.ts",
  "tools/aidlc-orchestrate.ts",
  "tools/aidlc-pdf.ts",
  "tools/aidlc-plan-approval-ask.ts",
  "tools/aidlc-plugin-build.ts",
  "tools/aidlc-plugin-commands.ts",
  "tools/aidlc-plugin-create.ts",
  "tools/aidlc-plugin-emit.ts",
  "tools/aidlc-plugin-produces-kinds.ts",
  "tools/aidlc-plugin-rules.ts",
]);

function isKiloShellCommand(command: string, cwd: string): boolean {
  const trimmed = command.trim();
  if (trimmed.startsWith("aidlc ")) return true;
  const aidlc = findAidlcCommand(cwd);
  if (!aidlc) return false;
  const aidlcCmd = typeof aidlc === "string" ? aidlc : aidlc[0];
  return trimmed.startsWith(aidlcCmd);
}

function isAidlcEntrypoint(command: string): boolean {
  const match = command.trim().match(AIDLC_ENTRYPOINT);
  if (!match) return false;
  const rel = `${match[1]}/${match[2]}`;
  return shippedAidlcEntrypoints.has(rel);
}

function isStandaloneEngineCall(command: string, cwd: string): boolean {
  const trimmed = command.trim();
  if (trimmed.startsWith("aidlc engine ")) return true;
  if (trimmed.startsWith("aidlc hook ") || trimmed.startsWith("aidlc state ")) return true;
  return false;
}

type KiloPluginInput = {
  tool: string;
  sessionID: string;
  callID?: string;
  agent?: string;
  args: Record<string, unknown>;
  output?: Record<string, unknown>;
  message?: { text: string };
  parts?: ChatPart[];
  cwd?: string;
};

function getAidlcCommand(cwd: string): readonly string[] {
  return DEFAULT_AIDLC_COMMAND;
}

function getPlatform(): NodeJS.Platform {
  return process.platform;
}

async function handleToolExecuteBefore(input: KiloPluginInput): Promise<{ args?: Record<string, unknown>; block?: boolean; reason?: string; toast?: EngineErrorToast }> {
  const cwd = input.cwd ?? process.cwd();
  const aidlcCommand = getAidlcCommand(cwd);
  const platform = getPlatform();

  if (input.tool === "task") {
    const result = await runCoreHook("aidlc-deliver-stage-rules.ts", {}, cwd, aidlcCommand, platform);
    // Exit 2 is the core hook's explicit refusal. Exit 3 is its documented
    // preload-fallback advisory; every other non-zero exit is an execution
    // failure and must not launch the delegated task.
    if (result.code !== 0 && result.code !== 3) {
      return {
        block: true,
        reason: result.stderr.trim() || "Stage delivery rules failed; delegated task blocked",
      };
    }
    const parsed = safeJsonParse(result.stdout);
    if (result.stdout.trim() && !parsed) {
      return { block: true, reason: "Stage delivery rules returned invalid JSON; delegated task blocked" };
    }
    if (parsed?.rewritePrompt) {
      return { ...(input.args ?? {}), ...parsed.rewritePrompt };
    }
  }

  if (input.tool === "shell") {
    const command = typeof input.args?.command === "string" ? input.args.command : "";
    if (isAidlcEntrypoint(command)) {
      return {};
    }
    if (isStandaloneEngineCall(command, cwd)) {
      return {};
    }
  }

  // state transition guard
  const transitionResult = await runCoreHook("aidlc-state-transition-guard.ts", {
    tool: input.tool,
    sessionID: input.sessionID,
    state: readState(cwd),
  }, cwd, aidlcCommand, platform);

  if (transitionResult.code !== 0) {
    return { block: true, reason: transitionResult.stderr.trim() || "State transition guard failed; operation blocked" };
  }

  // review freeze check
  const freezeResult = await runCoreHook("aidlc-review-freeze.ts", {
    tool: input.tool,
    sessionID: input.sessionID,
  }, cwd, aidlcCommand, platform);
  if (freezeResult.code !== 0) {
    return { block: true, reason: freezeResult.stderr.trim() || "Review-freeze guard failed; operation blocked" };
  }
  const freezeParsed = safeJsonParse(freezeResult.stdout);
  if (freezeParsed?.block) {
    return { block: true, reason: freezeParsed.reason ?? "Review in progress" };
  }

  // plan approval guard
  const planResult = await runCoreHook("aidlc-plan-approval-guard.ts", {
    tool: input.tool,
    sessionID: input.sessionID,
  }, cwd, aidlcCommand, platform);
  if (planResult.code !== 0) {
    return { block: true, reason: planResult.stderr.trim() || "Plan-approval guard failed; operation blocked" };
  }
  const planParsed = safeJsonParse(planResult.stdout);
  if (planParsed?.block) {
    return { block: true, reason: planParsed.reason ?? "Plan not approved" };
  }

  // reviewer scope check
  const scopeResult = await runCoreHook("aidlc-reviewer-scope.ts", {
    tool: input.tool,
    sessionID: input.sessionID,
    agent: input.agent,
  }, cwd, aidlcCommand, platform);
  if (scopeResult.code !== 0) {
    return { block: true, reason: scopeResult.stderr.trim() || "Reviewer-scope guard failed; operation blocked" };
  }

  return {};
}

async function handleToolExecuteAfter(input: KiloPluginInput): Promise<void> {
  const cwd = input.cwd ?? process.cwd();
  const aidlcCommand = getAidlcCommand(cwd);
  const platform = getPlatform();

  if (input.tool === "write" || input.tool === "edit" || input.tool === "apply_patch") {
    await runCoreHook("aidlc-write-audit-log.ts", {
      tool: input.tool,
      sessionID: input.sessionID,
      callID: input.callID,
      args: input.args,
      output: input.output,
    }, cwd, aidlcCommand, platform);

    await runCoreHook("aidlc-run-sensors.ts", {
      tool: input.tool,
      sessionID: input.sessionID,
      args: input.args,
      output: input.output,
    }, cwd, aidlcCommand, platform);
  }

  if (input.tool === "shell") {
    await runCoreHook("aidlc-rebuild-stage-graph.ts", {
      tool: input.tool,
      sessionID: input.sessionID,
      args: input.args,
    }, cwd, aidlcCommand, platform);
  }

  if (input.tool === "todowrite") {
    await runCoreHook("aidlc-sync-workflow-state.ts", {
      tool: input.tool,
      sessionID: input.sessionID,
      args: input.args,
    }, cwd, aidlcCommand, platform);
  }

  if (input.tool === "task") {
    await runCoreHook("aidlc-log-subagent.ts", {
      tool: input.tool,
      sessionID: input.sessionID,
      callID: input.callID,
      args: input.args,
      output: input.output,
    }, cwd, aidlcCommand, platform);
  }
}

async function handleChatMessage(input: { sessionID: string; parts?: ChatPart[]; text?: string }, cwd = process.cwd()): Promise<void> {
  const aidlcCommand = getAidlcCommand(cwd);
  const platform = getPlatform();

  const text = input.text ?? input.parts?.map(p => p.text ?? "").join("") ?? "";

  await runCoreHook("aidlc-session-start.ts", {
    sessionID: input.sessionID,
    text,
  }, cwd, aidlcCommand, platform);

  await runCoreHook("aidlc-record-human-turn.ts", {
    sessionID: input.sessionID,
    text,
  }, cwd, aidlcCommand, platform);
}

async function handleSessionIdle(input: { sessionID: string }, cwd = process.cwd()): Promise<void> {
  const aidlcCommand = getAidlcCommand(cwd);
  const platform = getPlatform();

  await runCoreHook("aidlc-continue-workflow.ts", {
    sessionID: input.sessionID,
    reason: "idle",
  }, cwd, aidlcCommand, platform);
  // Kilo exposes session.idle as an event, not a prompt-injection hook.
  // The core hook still runs for its side effects; its prompt directive cannot
  // be injected at this lifecycle point and is intentionally not fabricated.
}

async function handleSessionCompacting(input: { sessionID: string }, cwd = process.cwd()): Promise<void> {
  const aidlcCommand = getAidlcCommand(cwd);
  const platform = getPlatform();

  await runCoreHook("aidlc-validate-state.ts", {
    sessionID: input.sessionID,
    reason: "compacting",
  }, cwd, aidlcCommand, platform);
}

function readState(cwd: string): Record<string, unknown> {
  try {
    const statePath = join(cwd, "aidlc", "spaces", "default", "intents", "active-intent");
    const content = readFileSync(statePath, "utf-8");
    return { activeIntent: content.trim() };
  } catch {
    return {};
  }
}

function safeJsonParse(text: string): Record<string, unknown> | null {
  if (!text) return null;
  try {
    return JSON.parse(text) as Record<string, unknown>;
  } catch {
    return null;
  }
}

/**
 * Kilo's server-plugin contract is a module descriptor whose `server`
 * function returns Hooks. Hook inputs/outputs are distinct mutable objects;
 * tool arguments are changed through output.args and a blocking pre-tool
 * decision is expressed by throwing.
 */
const server: Plugin = async ({ directory }) => {
  const cwd = directory;
  console.info(`[AI-DLC] Kilo plugin loaded for ${cwd}`);

  return {
    "tool.execute.before": async (input, output) => {
      const result = await handleToolExecuteBefore({
        tool: input.tool,
        sessionID: input.sessionID,
        callID: input.callID,
        args: output.args ?? {},
        cwd,
      });

      if (result.block) {
        throw new Error(result.reason ?? "AI-DLC blocked this tool operation");
      }

      if (result.args) {
        output.args = result.args;
      } else {
        const { block: _block, reason: _reason, toast: _toast, ...rewrittenArgs } = result;
        if (Object.keys(rewrittenArgs).length > 0) {
          output.args = rewrittenArgs;
        }
      }
    },

    "tool.execute.after": async (input, output) => {
      await handleToolExecuteAfter({
        tool: input.tool,
        sessionID: input.sessionID,
        callID: input.callID,
        args: input.args ?? {},
        output: {
          title: output.title,
          output: output.output,
          metadata: output.metadata,
        },
        cwd,
      });
    },

    "chat.message": async (input, output) => {
      await handleChatMessage({
        sessionID: input.sessionID,
        parts: output.parts as ChatPart[],
      }, cwd);
    },

    event: async ({ event }) => {
      if (event.type === "session.idle") {
        await handleSessionIdle({
          sessionID: event.properties.sessionID,
        }, cwd);
      }
    },

    "experimental.session.compacting": async (input, _output) => {
      await handleSessionCompacting({ sessionID: input.sessionID }, cwd);
    },
  };
};

export default {
  id: "aidlc-kilo",
  server,
};
