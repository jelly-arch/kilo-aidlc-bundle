import { HarnessManifest } from "../../manifest-types";

export const manifest: HarnessManifest = {
  name: "kilo",
  entry: {
    command: "harness/kilo/command/aidlc.md",
    plugin: "harness/kilo/plugin/aidlc-kilo-adapter.ts",
  },
  projections: {
    ".aidlc/agents/aidlc-orchestrator.md": ".kilo/agents/aidlc-orchestrator.md",
    ".aidlc/agents/aidlc-composer-agent.md": ".kilo/agents/aidlc-composer-agent.md",
  },
  hooks: {
    "tool.execute.before": ["aidlc-deliver-stage-rules", "aidlc-plan-approval-guard", "aidlc-state-transition-guard", "aidlc-review-freeze", "aidlc-reviewer-scope"],
    "tool.execute.after": ["aidlc-write-audit-log", "aidlc-run-sensors", "aidlc-rebuild-stage-graph", "aidlc-sync-workflow-state", "aidlc-log-subagent"],
    "chat.message": ["aidlc-session-start", "aidlc-record-human-turn"],
    "session.idle": ["aidlc-continue-workflow"],
    "experimental.session.compacting": ["aidlc-validate-state"],
  },
  permissions: {
    edit: {
      ".aidlc/tools/**": "ask",
      ".aidlc/hooks/**": "ask",
      "*": "ask",
    },
    bash: {
      "aidlc engine *": "allow",
      "rm -r*": "ask",
      "git push *": "ask",
      "*": "ask",
    },
  },
};