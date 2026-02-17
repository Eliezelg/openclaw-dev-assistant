---
name: dev-runner
description: Lancer Claude Code CLI sur un workspace projet, monitorer, et rapporter
metadata:
  { "openclaw": { "requires": { "anyBins": ["claude"] } } }
---

# Dev Runner — Lancer Claude Code

## Pattern de base

Toujours lancer Claude Code avec PTY + background + workdir :

```bash
bash pty:true workdir:/workspaces/<projet> background:true timeout:1800 command:"claude '<instruction>

Quand tu as complètement terminé, exécute cette commande pour me notifier :
openclaw system event --text \"Dev terminé: <résumé en 1 ligne>\" --mode now

Rappels :
- Toujours créer une branche feat/<description> avant de modifier du code
- Conventional Commits (feat:, fix:, chore:)
- Ne jamais push sur main directement'"
```

La commande retourne un `sessionId`. Le conserver pour le monitoring.

## Avant le lancement — Assembler le contexte

Avant de lancer Claude Code, assembler le contexte projet :

1. **Lire project-state.json** via `project_state_read("<projet>")`
2. **Lire CLAUDE.md** du projet : `bash command:"cat /workspaces/<projet>/CLAUDE.md 2>/dev/null || echo 'Pas de CLAUDE.md'"`
3. **Derniers commits** : `bash command:"git -C /workspaces/<projet> log --oneline -5"`
4. **Branch actuelle** : `bash command:"git -C /workspaces/<projet> branch --show-current"`

Intégrer ces infos dans l'instruction passée à Claude Code.

## Commandes disponibles

### `/dev <instruction>` ou `/dev <projet> <instruction>`

**Si le projet n'est pas précisé**, résoudre via la logique du project-manager (skill project-manager.md).

**Flux complet :**

1. Résoudre le projet cible
2. Vérifier qu'aucune session Claude Code n'est déjà active sur ce projet (via `process action:list`)
3. Appliquer le git safety (voir skill git-safety.md) — créer branche checkpoint
4. Assembler le contexte (voir ci-dessus)
5. Lancer Claude Code avec `bash pty:true background:true`
6. Envoyer sur WhatsApp : « 🔄 #<sessionId> <projet> — Session lancée : <instruction courte> »
7. Monitorer (voir section Monitoring ci-dessous)

### `/dev stop` ou `/dev stop <projet>`

```bash
process action:kill sessionId:<sessionId>
```
Puis `git checkout pre-session/<id>` si rollback souhaité.

### `/dev logs` ou `/dev logs <projet>`

```bash
process action:log sessionId:<sessionId> offset:0
```
Envoyer les 50 dernières lignes sur WhatsApp (tronquer si trop long).

### `/dev rollback` ou `/dev rollback <session-id>`

Voir skill git-safety.md pour le rollback complet.

### `/dev status`

Lister les sessions actives via `process action:list`, afficher l'état de chaque projet.

## Monitoring en temps réel

Après le lancement, monitorer en polling :

```bash
# Vérifier si la session tourne encore
process action:poll sessionId:<sessionId>

# Lire le nouvel output (utiliser offset pour ne pas relire depuis le début)
process action:log sessionId:<sessionId> offset:<dernierOffset>
```

**Parsing du stdout Claude Code** pour détecter les milestones :
- `Created` / `Modified` / `Deleted` + nom de fichier → ✅ Fichier modifié
- `Running` / `Executing` → 🔄 Commande en cours
- `Error` / `Failed` / `TypeError` → ❌ Erreur détectée
- `?` en fin de ligne → ⚠️ Question de Claude Code

**Updates WhatsApp à envoyer :**
- Au lancement : `🔄 #<id> <projet> — Démarré`
- Chaque fichier modifié : `✅ <fichier>`
- Erreur : `❌ <erreur courte>`
- Question : voir section ci-dessous
- Terminé (via system event) : résumé final

## Forward des questions de Claude Code

Quand Claude Code pose une question dans stdout (ligne avec `?`) :

1. Extraire la question du stdout
2. Envoyer sur WhatsApp : `⚠️ #<sessionId> <projet> — Question : <question>`
3. Attendre la réponse de l'utilisateur
4. Forward la réponse : `process action:submit sessionId:<sessionId> data:"<réponse>"`
5. Continuer le monitoring

## Gestion des erreurs

- **Session inactive > 5 min sans output** → alerte : `⚠️ #<id> — Inactivité détectée. Vérifier ? [Oui] [Continuer]`
- **Timeout 30 min** → kill automatique + alerte + propose rollback
- **Crash** (exit code non-zéro) → alerte + logs des 20 dernières lignes + propose rollback

## Après la session

Quand la session se termine (via system event ou poll) :

1. Lire le log complet final : `process action:log sessionId:<sessionId> offset:0`
2. Résumer les changements : fichiers modifiés, tests, erreurs
3. Mettre à jour `project-state.json` via `project_state_write` (lastSession)
4. Proposer : `git diff --stat`, commit, tests

**Message WhatsApp de fin :**
```
✅ #<id> <projet> — Terminé en <durée>
📝 <résumé des changements>
💰 ~$<coût estimé>
Lancer les tests ? [Oui] [Non]
```
