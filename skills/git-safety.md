---
name: git-safety
description: Filet de sécurité git — checkpoint avant chaque session Claude Code, rollback si besoin
---

# Git Safety — Filet de sécurité

## Principe

Avant chaque session Claude Code, créer un checkpoint git. Si la session échoue ou produit du mauvais code, le rollback ramène à l'état exact d'avant la session.

## Avant chaque session dev

Exécuter dans l'ordre dans le workspace du projet :

```bash
# 1. Stash les changements non commités (si dirty)
bash command:"git -C /workspaces/<projet> stash 2>/dev/null; echo 'stash_done'"

# 2. Créer la branche checkpoint (snapshot de l'état actuel)
bash command:"git -C /workspaces/<projet> checkout -b pre-session/<sessionId>"

# 3. Revenir sur la branche principale (ex: main ou develop)
bash command:"git -C /workspaces/<projet> checkout main 2>/dev/null || git -C /workspaces/<projet> checkout develop"

# 4. Créer la branche de travail pour cette session
bash command:"git -C /workspaces/<projet> checkout -b feat/<description-courte>"
```

**Enregistrer** dans project-state.json : `checkpointBranch: "pre-session/<sessionId>"`, `workBranch: "feat/<description>"`.

## Après une session réussie

```bash
# Commit final Conventional Commits
bash command:"git -C /workspaces/<projet> add -A && git -C /workspaces/<projet> commit -m 'feat: <description>'"

# Supprimer le checkpoint (plus besoin)
bash command:"git -C /workspaces/<projet> branch -D pre-session/<sessionId>"
```

## Rollback — `/dev rollback` ou `/dev rollback <session-id>`

Si la session a produit du mauvais code ou a crashé :

```bash
# 1. Identifier le checkpoint
# sessionId est dans project-state.json → lastSession.id

# 2. Retourner sur la branche checkpoint
bash command:"git -C /workspaces/<projet> checkout pre-session/<sessionId>"

# 3. Réinitialiser main/develop au niveau du checkpoint (optionnel, avec confirmation)
# bash command:"git -C /workspaces/<projet> checkout main && git reset --hard pre-session/<sessionId>"

# 4. Conserver la branche feat/ pour analyse (ne pas supprimer)
```

Message WhatsApp :
```
✅ Rollback effectué — <projet> est revenu à l'état d'avant la session #<id>
La branche feat/<desc> est conservée pour analyse.
```

## Commits intermédiaires automatiques

Claude Code committera lui-même pendant la session (instructions dans le prompt).
Si Claude Code ne commite pas, on peut forcer un commit intermédiaire via :
```bash
process action:submit sessionId:<sessionId> data:"Fais un commit intermédiaire de tout ce que tu as fait jusqu'ici avec un message conventionnel\n"
```

## Conventions de nommage des branches

| Type | Pattern | Exemple |
|------|---------|---------|
| Checkpoint | `pre-session/<sessionId>` | `pre-session/s42` |
| Feature | `feat/<description-kebab>` | `feat/cerfa-receipts` |
| Fix | `fix/<description-kebab>` | `fix/payment-button-mobile` |
| Chore | `chore/<description-kebab>` | `chore/update-deps` |

## Conventional Commits

Format : `<type>(<scope optionnel>): <description>`

| Type | Quand |
|------|-------|
| `feat:` | Nouvelle fonctionnalité |
| `fix:` | Correction de bug |
| `chore:` | Maintenance, deps, config |
| `docs:` | Documentation uniquement |
| `refactor:` | Refactoring sans changement de comportement |
| `test:` | Ajout/modification de tests |
| `ci:` | CI/CD |

Exemples :
- `feat(cerfa): add PDF generation for receipts`
- `fix(auth): handle expired tokens correctly`
- `chore: update prisma to v6.5`
