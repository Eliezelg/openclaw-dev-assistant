#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────────────────────
# link-skills.sh — Lier les skills et plugins vers le workspace OpenClaw
# Crée des symlinks pour que OpenClaw les charge automatiquement
# Usage : bash scripts/link-skills.sh
# ─────────────────────────────────────────────────────────────────────────────
set -euo pipefail

REPO_DIR="$(cd "$(dirname "$0")/.." && pwd)"
OPENCLAW_WORKSPACE="${HOME}/.openclaw/workspace"
SKILLS_TARGET="${OPENCLAW_WORKSPACE}/skills"

echo "🔗 Liaison skills → ${SKILLS_TARGET}"
mkdir -p "${SKILLS_TARGET}"

# Lier chaque fichier .md des skills individuellement
for skill_file in "${REPO_DIR}/skills/"*.md; do
  skill_name="$(basename "$skill_file" .md)"
  target_dir="${SKILLS_TARGET}/${skill_name}"

  # Créer un dossier skill avec SKILL.md comme requis par OpenClaw
  mkdir -p "${target_dir}"
  ln -sf "${skill_file}" "${target_dir}/SKILL.md"

  echo "  ✅ ${skill_name} → ${target_dir}/SKILL.md"
done

echo ""
echo "🔗 Enregistrement des plugins dans la config..."
echo "  Les plugins sont référencés directement par chemin dans config.json5."
echo "  Assurez-vous que les plugins sont compilés (pnpm build) avant de lancer OpenClaw."
echo ""

# Vérifier que les plugins sont compilés
for plugin_dir in "${REPO_DIR}/plugins/"*/; do
  plugin_name="$(basename "$plugin_dir")"
  dist_file="${plugin_dir}dist/index.js"

  if [ -f "${dist_file}" ]; then
    echo "  ✅ ${plugin_name} — compilé"
  else
    echo "  ⚠️  ${plugin_name} — PAS compilé (lancer: pnpm build)"
  fi
done

echo ""
echo "✅ Liaison terminée."
echo "   Redémarrer OpenClaw pour prendre en compte les changements."
echo "   (Les skills .md sont rechargés à chaud sans redémarrage.)"
