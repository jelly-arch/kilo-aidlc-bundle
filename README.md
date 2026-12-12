# Kilo AI-DLC Bundle

A standalone, redistributable package of the AI-DLC (AI-Driven Development Lifecycle) engine configured for the Kilo CLI harness.

## What's included

- **`.aidlc/`** — AI-DLC engine v2.11.5 (full: agents, protocols, stages, tools, hooks, skills, sensors, scopes, knowledge)
- **`scripts/`** — Kilo harness source code and build pipeline
- **`setup.cmd` / `setup.ps1`** — One-command integration into any target project

## Prerequisites

- [bun](https://bun.sh) v1.4.5+ (`powershell -c "irm bun.sh/install.ps1 | iex"`)
- [Node.js](https://nodejs.org) v20+ (tested on v24)
- [Kilo CLI](https://kilo.ai)

## Quick start

### 1. Integrate into your project

```bash
# From your project root
/path/to/kilo-aidlc-bundle/setup.ps1
```

Or manually:

```bash
# Copy .aidlc/ engine
cp -r /path/to/kilo-aidlc-bundle/.aidlc/ .

# Copy build pipeline
cp -r /path/to/kilo-aidlc-bundle/scripts/ scripts/

# Run build
bun scripts/package.ts
```

### 2. Verify

```bash
aidlc engine doctor
aidlc engine status
```

### 3. Start working

```bash
aidlc engine orchestrate next --status
```

## Architecture

```
your-project/
├── .aidlc/               # AI-DLC engine (copied from bundle)
│   ├── agents/           # Expert personas (architect, developer, etc.)
│   ├── protocols/        # Stage protocols
│   ├── stages/           # Stage definitions
│   ├── tools/            # Framework CLI tools
│   ├── hooks/            # Automation hooks
│   └── skills/           # Invocable skills
├── aidlc/                # Workspace state (per-project, created at runtime)
├── scripts/              # Build pipeline (copied from bundle)
│   ├── package.ts        # Entry point
│   └── harness/kilo/     # Kilo adapter source
├── .kilo/                # Build output (generated, gitignored)
├── kilo.json             # Runtime config
└── AGENTS.md             # AI-DLC documentation
```

## Updating

```bash
cd /path/to/bundle
git pull
cd /path/to/your-project
/path/to/bundle/setup.ps1 --update
```

## Project-specific files (NOT in bundle)

After setup, these files are created on first use and are project-specific:

| Path | Purpose | Version-controlled? |
|------|---------|-------------------|
| `aidlc/spaces/default/memory/` | Custom rules (team.md, project.md) | Yes |
| `aidlc/spaces/default/codekb/` | Project code knowledge base | Yes |
| `aidlc/spaces/default/intents/` | Workflow records | Yes |
| `aidlc/spaces/default/knowledge/` | Team documents | Yes |
| `aidlc/active-memory/` | Machine-local memory cache | No (gitignored) |