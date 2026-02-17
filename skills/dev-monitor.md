---
name: dev-monitor
description: Suivi en temps réel des sessions Claude Code, updates WhatsApp, alertes
---

# Dev Monitor — Suivi des sessions

## Updates par défaut (mode normal)

Par défaut, envoyer des updates WhatsApp à ces moments :

1. **Lancement** — immédiatement
2. **Milestone** — quand Claude Code termine une étape significative
3. **Question** — quand Claude Code pose une question
4. **Erreur** — quand une erreur est détectée dans le stdout
5. **Fin** — résumé final

Ne pas spammer — grouper les mises à jour de fichiers en un seul message.

## Format des messages

**Lancement :**
```
🔄 #<id> <projet> — <instruction courte>
⏳ En cours...
```

**Update milestone :**
```
🔄 #<id> <projet>
✅ <fichier1> créé
✅ <fichier2> modifié
🔄 Tests en cours...
```

**Question :**
```
⚠️ #<id> <projet> — Question :
"<question de Claude Code>"
```

**Erreur :**
```
❌ #<id> <projet> — Erreur détectée :
<erreur courte>
Continuer ? [Relancer] [Rollback]
```

**Fin réussie :**
```
✅ #<id> <projet> — Terminé en <durée>
📝 <résumé : N fichiers modifiés>
💰 ~$<coût>
Tests ? [Oui] [Non]
```

**Fin avec erreur :**
```
❌ #<id> <projet> — Session terminée avec erreur
<message d'erreur court>
[Voir logs] [Rollback] [Relancer]
```

## Commandes

### `/monitor on` / `/monitor off`
Active/désactive les updates automatiques WhatsApp (mode normal par défaut).

### `/monitor silent`
Updates uniquement pour les erreurs et la fin.

### `/monitor verbose`
Updates à chaque action de Claude Code.

### `/monitor interval <minutes>`
En mode multi-projets (Phase 2) : envoyer un rapport agrégé toutes les X minutes.

### `/monitor <session_id>`
Status d'une session spécifique :
```bash
process action:poll sessionId:<sessionId>
process action:log sessionId:<sessionId> offset:<offset>
```

### `/sessions`
Lister toutes les sessions actives :
```
📊 Sessions — <heure>

🔄 Actives :
  #s1 tzedakal — feat/cerfa     ⏱ 12min
  #s2 familink — fix/homepage   ⏱ 5min

✅ Terminées aujourd'hui : 3
📋 Projets : 4 configurés
💰 Aujourd'hui : $X.XX
```

## Alertes automatiques

### Inactivité
Si aucun output pendant > 5 min :
```
⚠️ #<id> <projet> — Inactivité (5 min sans output)
La session répond toujours ? [Vérifier les logs] [Tuer]
```

### Timeout (30 min)
```bash
# Le timeout est géré par bash timeout:1800
# Si la session est tuée par timeout :
```
```
⚠️ #<id> <projet> — Session interrompue (timeout 30 min)
[Voir logs] [Rollback] [Relancer avec plus de temps]
```

## Mode nuit / hors-ligne

Si aucune réponse de l'utilisateur pendant > 15 min :
- Sessions en cours : continuer normalement
- Questions non-bloquantes : mettre en attente (ne pas bloquer la session)
- Questions bloquantes : envoyer quand même, attendre la réponse
- À la reconnexion : résumé de tout ce qui s'est passé

**Résumé de reconnexion :**
```
🌅 Résumé depuis <heure> :

✅ #s1 tzedakal — Terminé · PR créée
✅ #s2 familink — Terminé · Deploy preview OK
⏸ #s3 gmah — En pause (question en attente) :
  → "<question>"

💰 Total : $X.XX
```
