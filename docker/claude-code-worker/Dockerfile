# ─────────────────────────────────────────────────────────────────────────────
# claude-code-worker — Image Docker pour sessions Claude Code isolées (Phase 2)
# Chaque session parallèle tourne dans un conteneur séparé avec :
#   - Limites CPU et RAM (--cpus=2 --memory=3g)
#   - Bind mount du workspace projet uniquement
#   - Accès réseau whitlisté (npm, GitHub, Vercel, Railway)
# ─────────────────────────────────────────────────────────────────────────────
FROM node:22-bookworm-slim

# Métadonnées
LABEL maintainer="openclaw-dev-assistant"
LABEL description="Worker Claude Code isolé pour sessions parallèles"

# Variables d'environnement
ENV NODE_ENV=production
ENV DEBIAN_FRONTEND=noninteractive

# ── Dépendances système ───────────────────────────────────────────────────
RUN apt-get update -qq && apt-get install -y -qq --no-install-recommends \
  git \
  curl \
  wget \
  jq \
  openssh-client \
  ca-certificates \
  gnupg \
  && rm -rf /var/lib/apt/lists/*

# ── GitHub CLI ────────────────────────────────────────────────────────────
RUN curl -fsSL https://cli.github.com/packages/githubcli-archive-keyring.gpg \
    | dd of=/usr/share/keyrings/githubcli-archive-keyring.gpg \
  && chmod go+r /usr/share/keyrings/githubcli-archive-keyring.gpg \
  && echo "deb [arch=$(dpkg --print-architecture) signed-by=/usr/share/keyrings/githubcli-archive-keyring.gpg] https://cli.github.com/packages stable main" \
    | tee /etc/apt/sources.list.d/github-cli.list > /dev/null \
  && apt-get update -qq \
  && apt-get install -y -qq --no-install-recommends gh \
  && rm -rf /var/lib/apt/lists/*

# ── Claude Code CLI ───────────────────────────────────────────────────────
RUN npm install -g @anthropic-ai/claude-code --silent

# ── pnpm (pour les projets qui l'utilisent) ───────────────────────────────
RUN npm install -g pnpm@latest --silent

# ── Utilisateur non-root ──────────────────────────────────────────────────
# Le workspace est monté en bind mount, on tourne en user node (uid 1000)
USER node
WORKDIR /workspace

# ── Git config globale ────────────────────────────────────────────────────
RUN git config --global user.name "OpenClaw Dev Assistant" \
  && git config --global user.email "dev-assistant@openclaw.local" \
  && git config --global init.defaultBranch main

# Pas d'ENTRYPOINT fixe — le conteneur est utilisé via docker run avec une commande
# Exemple d'utilisation depuis le dev-runner :
# docker run --rm -it \
#   --cpus=2 --memory=3g \
#   -v /workspaces/tzedakal:/workspace \
#   -e ANTHROPIC_API_KEY=$ANTHROPIC_API_KEY \
#   -e GITHUB_TOKEN=$GITHUB_TOKEN \
#   --network=claude-worker-net \
#   claude-code-worker \
#   claude "Ajoute le bouton CERFA" --dangerously-skip-permissions
