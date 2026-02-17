---
name: spec-writer
description: Générer des specs techniques détaillées depuis une idée (texte ou vocal)
---

# Spec Writer — Génération de specs

## Commandes

### `/spec <idée>` — Générer une spec

**Flux :**
1. Recevoir l'idée (texte libre ou message vocal → transcription automatique)
2. Demander le projet cible si non précisé
3. Générer une spec complète (voir format ci-dessous)
4. Envoyer la spec sur WhatsApp en sections
5. Demander : « Affiner, approuver, ou annuler ? »

**Pour les specs complexes**, utiliser `sessions.spawn` avec Opus :
```
Lancer une session Opus pour générer une spec approfondie sur : <idée>
```

**Pour les specs simples**, générer directement.

### `/spec refine` — Affiner la spec en cours

Modifier la spec selon les retours. Renvoyer la section modifiée.

### `/spec approve` — Approuver et lancer le dev

Après approbation :
1. Sauvegarder la spec comme `CLAUDE.md` dans le workspace du projet
2. Proposer de lancer immédiatement : « Lancer le dev ? [Oui] [Plus tard] »
3. Si Oui → déclencher le dev-runner avec la spec comme instruction

### `/spec show` — Afficher la spec en cours

## Format de la spec générée

```markdown
# Spec : <titre>
**Projet :** <nom>
**Date :** <date>
**Complexité estimée :** Simple / Moyenne / Complexe

## Description
<ce que la feature fait en 2-3 phrases>

## User stories
- En tant que <qui>, je veux <quoi> pour <pourquoi>
- ...

## Composants / Fichiers à créer ou modifier
- `src/components/<Composant>.tsx` — <description>
- `src/app/api/<route>/route.ts` — <description>
- `prisma/schema.prisma` — <modifications si besoin>
- ...

## Endpoints API
| Méthode | Route | Description | Auth |
|---------|-------|-------------|------|
| POST | /api/... | ... | Oui |

## Schema Prisma (si applicable)
\`\`\`prisma
model ... { ... }
\`\`\`

## Contraintes techniques
- <contrainte 1>
- <contrainte 2>

## Tests à écrire
- <test 1>
- <test 2>

## Estimation
- Complexité : <Simple / Moyenne / Complexe>
- Fichiers concernés : ~<N>
```

## Génération du CLAUDE.md projet

Quand une spec est approuvée, générer/mettre à jour le `CLAUDE.md` du projet :

```markdown
# <Projet> — Contexte pour Claude Code

## Stack technique
<stack depuis project-state.json>

## Conventions
- Composants dans src/components/
- API dans src/app/api/
- Tests avec Vitest (coverage 80% min)
- Conventional Commits

## Tâche en cours
<spec approuvée>

## Rappels
- Créer une branche feat/<description> avant de commencer
- Commiter régulièrement avec des messages conventionnels
- Ne jamais push sur main
```

## Notes pour les messages vocaux

OpenClaw transcrit automatiquement les messages vocaux WhatsApp.
Si le message est vocal, reconnaître le contexte et générer la spec normalement.
Annoncer : « 🎤 Message vocal reçu — Génération de la spec... »
