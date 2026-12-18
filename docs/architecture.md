# Architecture

## Vue d'ensemble

Architecture feature-based en couches, avec séparation stricte entre logique métier pure, accès aux données et présentation. Les appels IA sont exclusivement côté serveur (Supabase Edge Functions).

```
┌─────────────────────────────────────────────────────────┐
│  src/app (expo-router)  — navigation, gates d'auth      │
├─────────────────────────────────────────────────────────┤
│  src/features + src/components/ui — présentation        │
│  (écrans, exercise engine, design system)               │
├─────────────────────────────────────────────────────────┤
│  src/hooks (TanStack Query) · src/store (Zustand)       │
├─────────────────────────────────────────────────────────┤
│  src/services — accès données Supabase                  │
├─────────────────────────────────────────────────────────┤
│  src/domain — logique métier PURE (aucune dépendance    │
│  React/Supabase, 100 % testée par Vitest)               │
├─────────────────────────────────────────────────────────┤
│  src/infrastructure — clients Supabase, Storage,        │
│  Edge Functions, entitlements                           │
└─────────────────────────────────────────────────────────┘
         │ (HTTPS, clé anon + RLS)
┌────────▼────────────────────────────────────────────────┐
│  Supabase : PostgreSQL (24 tables, RLS) · Storage ·     │
│  Edge Functions IA (clés LLM côté serveur uniquement)   │
└─────────────────────────────────────────────────────────┘
```

## Couches

### Domaine (`src/domain/`) — le cœur testable

| Module | Rôle |
|---|---|
| `spaced-repetition.ts` | Modèle inspiré FSRS : stabilité, réviviscibilité `exp(-t/stabilité)`, pénalité des réponses aidées (qualité ×0.5, pas de série autonome). « Mastered » exige score ≥ 85 **et** série autonome ≥ 2. |
| `scheduler.ts` | Priorisation topologique des prérequis + urgence, planification contrainte par jours disponibles / repos / minutes/jour, `coverage` et avertissement explicite si le temps est insuffisant. |
| `correction.ts` | Scoring par type : exact match (normalisation accents), mots-clés (fuzzy, seuil 70 %), trous, QCM multiple (pénalité des faux positifs), classement (60 % positions + 40 % adjacences), associations. |
| `grade-estimation.ts` | Estimation /20 pondérée par importance, intervalle d'incertitude (tentatives, péremption > 7 j, taux d'erreurs), confiance low/medium/high, facteurs explicatifs. |
| `errors-taxonomy.ts` | Classification en 6 types (connaissance, mémorisation, compréhension, raisonnement, inattention, méthodologie), résolution progressive (1 validation → candidate, 3 → résolue), rechute remise à zéro. |
| `path-assembly.ts` | 5 phases pédagogiques, allègement pour contenus courts, déblocage par seuil de maîtrise (65), progression du parcours. |
| `xp.ts` | XP par événement (maîtrise > activité > temps), niveaux (croissance ×1.15), objectif quotidien. |

### Services (`src/services/`)

Accès Supabase typé : `auth`, `subjects`, `lessons` (import + upload + déclenchement d'analyse asynchrone), `assessments`, `paths` (génération de parcours : analyse → planification → modules/activités), `exercises` (`recordAnswer` : mastery via FSRS, `review_schedules`, erreurs classées), `mistakes`, `stats`, `profile` (XP via RPC, abonnement, préférences).

### Exercise engine (`src/features/exercises/`)

- `evaluator.ts` — évaluation locale pour tous les types d'exercices, indépendante de l'IA ; les payloads générés par l'IA sont validés avant usage.
- `QuestionView.tsx` — composants de réponse réutilisables (QCM simple/multiple, trous, associations, classements, flashcards avec révélation, vrai/faux justifié, rédaction libre).

Un score obtenu après affichage de la solution est marqué « aidé » : il ne construit jamais de maîtrise autonome.

## Backend

### Schéma PostgreSQL (`supabase/migrations/0001_initial_schema.sql`)

24 tables : `profiles`, `subjects`, `chapters`, `lessons`, `lesson_documents`, `ai_content_versions`, `extracted_knowledge`, `assessments`, `assessment_lessons`, `learning_paths`, `learning_modules`, `learning_activities`, `exercise_questions`, `user_answers`, `knowledge_mastery`, `review_schedules`, `error_records`, `study_sessions`, `user_statistics`, `achievements`, `user_achievements`, `subscriptions`, `notification_preferences`, `ai_cache`.

- RLS activée partout, politiques owner-only (`auth.uid() = user_id`), jointures sécurisées pour modules/activités.
- Trigger `handle_new_user` (création du profil + préférences).
- Fonctions `add_xp` (atomique) et `delete_my_data` (RGPD : suppression complète par l'utilisateur).
- Traçabilité des contenus IA via `ai_content_versions` ; cache de génération dans `ai_cache` (hash SHA-256, TTL 24 h).
- Les statistiques agrégées peuvent être recalculées depuis les événements sources (`user_answers`, `study_sessions`, `error_records`).

### Edge Functions IA (`supabase/functions/`)

- `_shared/llm.ts` — passerelle provider-agnostic (Mistral → OpenAI → Anthropic en chaîne de repli), sortie JSON structurée extraite et validée.
- `analyze-document` — OCR + structuration en unités de connaissances (notions, définitions, dates, formules, prérequis), versionnage, marquage explicite des compléments extérieurs au document.
- `generate-exercises` — génération de questions typées, mode remédiation depuis les erreurs, cache 24 h.
- `generate-path-exercises` — pré-génération par activité selon le type d'activité du parcours.

## Design system (`src/theme/`)

Tokens centralisés : palette (Primary #2563EB, Midnight #111827, Error #EF4444, Accent #8B5CF6…), Inter 400/500/600/700 (Display 28–32 → Caption 12), grille 4 px, rayons 12–18 px, ombres diffuses légères, palette de couleurs matières. Composants UI : Button, Card, TextField, Badge, ProgressBar, Skeleton (Reanimated), EmptyState, ErrorBanner. Micro-interactions Reanimated, feedback haptique ciblé.

## Décisions notables

- **Séparation IA / métier / UI** : le domaine ne connaît ni l'IA ni Supabase ; l'IA produit des payloads validés, la correction et la maîtrise restent déterministes et testables.
- **Maîtrise ≠ temps passé** : XP et déblocage reposent sur scores, séries autonomes et rétentions vérifiées.
- **Honnêteté pédagogique** : couverture incomplète signalée, estimation de note toujours accompagnée d'un intervalle et de facteurs, aucune garantie de résultat.
- **Entitlements serveur** : limites Free/Plus/Premium vérifiées avant génération ; aucune simulation de paiement.
