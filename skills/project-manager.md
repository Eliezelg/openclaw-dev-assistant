---
name: project-manager
description: Gestion multi-projets — créer, importer, switcher, status
---

# Gestion multi-projets

## Format project-state.json

Chaque projet a un `project-state.json` à la racine de son workspace :

```json
{
  "name": "tzedakal",
  "repo": "https://github.com/eliezer/tzedakal",
  "workspacePath": "/workspaces/tzedakal",
  "stack": {
    "frontend": "Next.js 15 (App Router) + Tailwind + shadcn/ui",
    "backend": "NestJS + Prisma + PostgreSQL",
    "payments": "Meshulam (IL) + Stripe (international)",
    "deploy": { "frontend": "Vercel", "backend": "Railway" },
    "tests": "Vitest, coverage 80% min",
    "i18n": ["he", "fr", "en"]
  },
  "conventions": {
    "components": "src/components/",
    "api": "src/app/api/",
    "commits": "conventional"
  },
  "default": false,
  "lastSession": null,
  "openIssues": [],
  "techDebt": []
}
```

## Résolution du projet actif

Quand un message ne précise pas le projet, résoudre dans cet ordre :
1. Si une seule session Claude Code est active → c'est ce projet
2. Si un projet est marqué `"default": true` dans son `project-state.json` → c'est celui-là
3. Si le message contient un mot-clé reconnu (nom du projet, feature connue) → détection automatique
4. Sinon → demander : « Sur quel projet ? » et lister les projets disponibles

## Commandes

### `/projects list` ou `status`
Utiliser `project_state_list` pour lister tous les projets, puis afficher :
```
📋 Projets (4) :
  ✅ tzedakal    — Next.js + NestJS    [défaut] · dernière session il y a 2h
  ✅ familink    — Next.js             · dernière session il y a 1j
  ✅ gmah        — React + Flask       · aucune session
  ✅ client-law  — HTML statique       · aucune session
```

### `/project import <repo-url>`
1. `bash command:"git clone <repo-url> /workspaces/<nom>"`
2. Analyser `package.json`, `prisma/schema.prisma`, `tsconfig.json`, `vercel.json`, etc. avec `bash command:"cat /workspaces/<nom>/package.json"` etc.
3. Générer `project-state.json` avec la stack détectée
4. Générer un `CLAUDE.md` minimal à la racine du projet
5. Générer un `.claudeignore` (node_modules, dist, .next, *.log, coverage/)
6. Utiliser `project_state_write` pour sauvegarder
7. Confirmer : « ✅ <nom> importé. Stack détectée : [stack]. Ajuster ? »

### `/project switch <nom>` ou `switch <nom>`
1. Utiliser `project_state_read` pour vérifier que le projet existe
2. Confirmer : « ✅ Projet actif : <nom> ([stack]) »
3. Pour les commandes suivantes sans préciser de projet, utiliser ce projet

### `/project default <nom>`
1. Lire tous les projets avec `project_state_list`
2. Mettre `"default": false` sur tous les autres projets via `project_state_write`
3. Mettre `"default": true` sur le projet cible
4. Confirmer : « ✅ <nom> défini comme projet par défaut »

### `/project status` ou `/project status <nom>`
Afficher l'état détaillé d'un projet ou de tous :
```
📊 tzedakal — Dernière session : il y a 2h (✅ succès)
Stack : Next.js 15 + NestJS + Prisma
Deploy : Vercel (front) · Railway (back)
Issues ouvertes : 2
Tech debt : 1 item
```

### `/project archive <nom>`
Confirmer avant, puis renommer le dossier workspace et mettre `"archived": true`.

## Création d'un nouveau projet from scratch

### `/project create <nom>`
1. `bash command:"mkdir -p /workspaces/<nom> && cd /workspaces/<nom> && git init"`
2. Demander : stack technique, repo GitHub (si existant), deploy target
3. Créer `project-state.json` avec les infos fournies
4. Créer un `CLAUDE.md` template
5. Créer un `.claudeignore` standard
