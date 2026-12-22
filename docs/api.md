# API

## Edge Functions (Supabase)

Toutes les fonctions exigent le JWT utilisateur (`Authorization: Bearer <access_token>`, transmis automatiquement par `supabase.functions.invoke`). Les clés des fournisseurs de LLM ne sont définies que dans les secrets Supabase — jamais dans le client.

### `POST /functions/v1/analyze-document`

Analyse un document de cours importé (photo ou PDF) : OCR, structuration en unités de connaissances, versionnage.

```jsonc
// Requête
{ "documentId": "uuid" }   // le fichier est lu depuis Storage côté serveur

// Réponse 200
{
  "knowledgeUnits": [
    {
      "title": "La planification centralisée",
      "kind": "concept",               // concept | definition | date | formula | diagram
      "content": "…",
      "prerequisiteTitles": ["L'économie soviétique"],
      "difficulty": 4,
      "externalComplement": false       // true = complément absent du document source
    }
  ],
  "version": 3
}
```

Le document original est conservé ; `externalComplement: true` identifie explicitement toute information non présente dans la source. Chaque exécution crée une ligne dans `ai_content_versions`.

### `POST /functions/v1/generate-exercises`

Génère des exercices pour une liste de notions, avec cache 24 h (hash SHA-256 des paramètres). Mode remédiation possible à partir des erreurs enregistrées.

```jsonc
// Requête
{
  "conceptIds": ["uuid", "…"],
  "count": 8,
  "kinds": ["mcq_single", "cloze", "open_question"],   // optionnel
  "remediationErrorIds": ["uuid"]                      // optionnel
}

// Réponse 200
{
  "questions": [
    {
      "kind": "mcq_single",
      "prompt": "…",
      "payload": { "options": ["…"], "correctIndex": 2 },
      "explanation": "…",
      "conceptId": "uuid",
      "difficulty": 3
    }
  ],
  "cached": false
}
```

### `POST /functions/v1/generate-path-exercises`

Pré-génère les questions d'une activité de parcours selon son type (`guided_reading`, `flashcards`, `mock_exam`, …).

```jsonc
{ "pathId": "uuid" }
// → { "status": "done", "created": 24 }
```

## RPC PostgreSQL

| Fonction | Signature | Rôle |
|---|---|---|
| `add_xp` | `add_xp(p_amount int)` | Met à jour l'XP et la série quotidienne du profil courant. |
| `award_activity_novas` | `award_activity_novas(activity_id uuid)` | Accorde 10 Novas une seule fois pour une activité appartenant à l'utilisateur. |
| `sync_achievements` | `sync_achievements()` | Recalcule les badges à partir des événements réels. |
| `delete_my_data` | `delete_my_data()` | Suppression RGPD complète des données de l'utilisateur appelant. |

## Base de données — tables principales

`profiles`, `subjects`, `chapters`, `lessons`, `lesson_documents`, `ai_content_versions`, `extracted_knowledge`, `assessments`, `assessment_lessons`, `learning_paths`, `learning_modules`, `learning_activities`, `exercise_questions`, `user_answers`, `knowledge_mastery`, `review_schedules`, `error_records`, `study_sessions`, `user_statistics`, `achievements`, `user_achievements`, `subscriptions`, `notification_preferences`, `notifications`, `novas`, `novas_transactions`, `ai_cache`.

Contraintes générales : clés primaires UUID, clés étrangères avec `ON DELETE CASCADE` dans la chaîne de propriété, colonnes `created_at` / `updated_at`, suppression douce (`deleted_at`) sur les contenus, RLS owner-only partout (`auth.uid() = user_id`), politiques de jointure pour les modules/activités de parcours.

## Entitlements (abonnements)

Limites vérifiées côté serveur avant génération de parcours :

| Plan | Prix | Parcours actifs | Génération IA | Analytics |
|---|---|---|---|---|
| GRATUIT | 0 € | limité | essentielle | fondamentales |
| PRO | 2,99 €/mois | supérieur | améliorée | détaillées |
| PREMIUM | 7,99 €/mois | étendu | complète | avancées |

Achat intégré via RevenueCat (StoreKit / Google Play Billing) ; aucun abonnement n'est actif sans validation du fournisseur de paiement. Consentement parental requis pour les mineurs (seuil configurable, 15 ans par défaut).
