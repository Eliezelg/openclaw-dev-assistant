# OpenClaw Dev Assistant

Assistant de développement autonome piloté par WhatsApp. Gère plusieurs projets en parallèle, lance Claude Code, surveille les sessions, et rapporte les résultats.

## Architecture

```
WhatsApp/Telegram → OpenClaw Gateway → Skills (agent instructions)
                                    → Plugins (outils custom)
                                    → Claude Code CLI (via bash pty)
                                    → workspaces/<projet>/
```

## Contenu du repo

- `skills/` — Instructions pour l'agent OpenClaw (fichiers Markdown)
- `plugins/` — Outils TypeScript custom (project-state, cost-tracker)
- `config/` — Template de configuration OpenClaw
- `docker/` — Isolation des sessions Claude Code (Phase 2)
- `scripts/` — Installation VPS + liaison des skills

## Installation VPS (Ubuntu 24.04)

```bash
# 1. Cloner ce repo sur le VPS
git clone https://github.com/<toi>/openclaw-dev-assistant.git ~/openclaw-dev-assistant
cd ~/openclaw-dev-assistant

# 2. Lancer le script d'installation complet
bash scripts/install.sh

# 3. Configurer OpenClaw
cp config/config.json5.template ~/.openclaw/config.json5
# Éditer config.json5 : numéro WhatsApp, tokens API, etc.

# 4. Lancer OpenClaw
openclaw onboard --install-daemon
openclaw gateway
```

## Développement local (Windows + WSL2)

```bash
# Dans WSL2
pnpm install
pnpm build            # Compile les plugins TypeScript
bash scripts/link-skills.sh   # Lie skills/ et plugins/ vers ~/.openclaw/workspace/
```

## Phases

| Phase | Semaines | Objectif |
|-------|----------|----------|
| **0** | 1-2 | VPS + bridge Claude Code validé |
| **1** | 3-6 | Multi-projets + dev séquentiel |
| **2** | 7-10 | Event bus + parallélisme Docker |
| **3** | 11-14 | Deploy + review + screenshots |

## Commandes principales

```
/projects list                   → Liste tous les projets
/project import <url>            → Importe un repo existant
/project switch <nom>            → Change de projet actif
/project default <nom>           → Projet par défaut
/dev <instruction>               → Lance Claude Code sur le projet actif
/dev <projet> <instruction>      → Lance sur un projet spécifique
/dev stop                        → Arrête la session en cours
/dev rollback                    → Restaure avant la dernière session
/monitor on                      → Active les updates WhatsApp
/spec <idée>                     → Génère une spec depuis une idée
/costs today                     → Coûts API du jour
```
