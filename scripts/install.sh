#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────────────────────
# install.sh — Setup VPS complet pour OpenClaw Dev Assistant
# Ubuntu 24.04 LTS — Hetzner CX41 ou équivalent
# Usage : bash scripts/install.sh
# ─────────────────────────────────────────────────────────────────────────────
set -euo pipefail

REPO_DIR="$(cd "$(dirname "$0")/.." && pwd)"
WORKSPACES_DIR="/workspaces"
METRICS_DIR="/home/openclaw/metrics"
LOGS_DIR="/home/openclaw/logs"
BACKUPS_DIR="/home/openclaw/backups"

echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "  OpenClaw Dev Assistant — Installation VPS"
echo "  Repo : $REPO_DIR"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

# ── 1. Mise à jour système ─────────────────────────────────────────────────
echo ""
echo "▶ 1/9  Mise à jour du système..."
sudo apt-get update -qq
sudo apt-get upgrade -y -qq

# ── 2. Dépendances de base ────────────────────────────────────────────────
echo "▶ 2/9  Installation des dépendances de base..."
sudo apt-get install -y -qq \
  curl \
  git \
  wget \
  unzip \
  tar \
  jq \
  htop \
  build-essential \
  ca-certificates \
  gnupg

# ── 3. Node.js 22 + pnpm ──────────────────────────────────────────────────
echo "▶ 3/9  Installation Node.js 22..."
if ! command -v node &>/dev/null || [[ "$(node -v)" != v22* ]]; then
  curl -fsSL https://deb.nodesource.com/setup_22.x | sudo bash -
  sudo apt-get install -y -qq nodejs
fi
echo "  Node.js : $(node -v)"

echo "  Installation pnpm..."
npm install -g pnpm@latest --silent
echo "  pnpm : $(pnpm -v)"

# ── 4. OpenClaw ───────────────────────────────────────────────────────────
echo "▶ 4/9  Installation OpenClaw..."
npm install -g openclaw@latest --silent
echo "  OpenClaw : $(openclaw --version 2>/dev/null || echo 'installé')"

# ── 5. Claude Code CLI ────────────────────────────────────────────────────
echo "▶ 5/9  Installation Claude Code CLI..."
npm install -g @anthropic-ai/claude-code --silent
echo "  Claude Code : $(claude --version 2>/dev/null || echo 'installé')"

# ── 6. GitHub CLI ─────────────────────────────────────────────────────────
echo "▶ 6/9  Installation GitHub CLI..."
if ! command -v gh &>/dev/null; then
  type -p curl >/dev/null || sudo apt install curl -y
  curl -fsSL https://cli.github.com/packages/githubcli-archive-keyring.gpg \
    | sudo dd of=/usr/share/keyrings/githubcli-archive-keyring.gpg
  sudo chmod go+r /usr/share/keyrings/githubcli-archive-keyring.gpg
  echo "deb [arch=$(dpkg --print-architecture) signed-by=/usr/share/keyrings/githubcli-archive-keyring.gpg] https://cli.github.com/packages stable main" \
    | sudo tee /etc/apt/sources.list.d/github-cli.list > /dev/null
  sudo apt update -qq
  sudo apt install -y -qq gh
fi
echo "  gh : $(gh --version | head -1)"

# ── 7. Caddy (reverse proxy) ──────────────────────────────────────────────
echo "▶ 7/9  Installation Caddy..."
if ! command -v caddy &>/dev/null; then
  sudo apt install -y -qq debian-keyring debian-archive-keyring apt-transport-https
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' \
    | sudo gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' \
    | sudo tee /etc/apt/sources.list.d/caddy-stable.list
  sudo apt update -qq
  sudo apt install -y -qq caddy
fi
echo "  Caddy : $(caddy version)"

# ── 8. Docker (Phase 2 — isolation sessions) ──────────────────────────────
echo "▶ 8/9  Installation Docker..."
if ! command -v docker &>/dev/null; then
  curl -fsSL https://get.docker.com | sudo bash
  sudo usermod -aG docker "$USER"
  echo "  ⚠️  Docker installé. Reconnectez-vous pour que les permissions prennent effet."
else
  echo "  Docker : $(docker --version)"
fi

# ── 9. Structure des répertoires ──────────────────────────────────────────
echo "▶ 9/9  Création de la structure des répertoires..."
sudo mkdir -p "$WORKSPACES_DIR"
sudo chown "$USER:$USER" "$WORKSPACES_DIR"
mkdir -p "$METRICS_DIR" "$LOGS_DIR" "$BACKUPS_DIR"
mkdir -p "$LOGS_DIR/sessions" "$LOGS_DIR/audit"

# Build des plugins TypeScript
echo ""
echo "▶ Build des plugins TypeScript..."
cd "$REPO_DIR"
pnpm install --silent
pnpm build

# Liaison des skills et plugins
echo "▶ Liaison des skills vers OpenClaw workspace..."
bash "$REPO_DIR/scripts/link-skills.sh"

# ─────────────────────────────────────────────────────────────────────────────
echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "  ✅ Installation terminée !"
echo ""
echo "  Étapes suivantes :"
echo "  1. Copier la config :  cp $REPO_DIR/config/config.json5.template ~/.openclaw/config.json5"
echo "  2. Éditer la config :  nano ~/.openclaw/config.json5"
echo "     → Remplir : numéro WhatsApp, token Telegram, ANTHROPIC_API_KEY"
echo "  3. Définir la clé API : export ANTHROPIC_API_KEY='sk-ant-...'"
echo "     → Ajouter dans ~/.bashrc pour la persistance"
echo "  4. Authentifier GitHub : gh auth login"
echo "  5. Lancer OpenClaw :   openclaw gateway"
echo "     → Scanner le QR code WhatsApp affiché"
echo "  6. Test :              Envoyer 'bonjour' sur WhatsApp"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
