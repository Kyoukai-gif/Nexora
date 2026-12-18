# Reviza

Application mobile EdTech premium d'acquisition durable des connaissances : importez vos cours, l'IA les structure, et un moteur pédagogique adaptatif construit un parcours de révision personnalisé jusqu'au contrôle.

## Fonctionnalités

- **Mes cours** — hiérarchie Matières → Chapitres → Leçons → Documents. Import de photos de cours (multi-pages) et de PDF, upload sécurisé vers Supabase Storage, analyse IA (OCR, extraction des notions, définitions, dates, formules, prérequis) avec versionnage des contenus générés et conservation du document original.
- **Créer un contrôle** — formulaire progressif (informations, objectifs, disponibilité, profil pédagogique) avec estimation de charge en temps réel.
- **AI Learning Engine** — pipeline complet : décomposition des connaissances, cartographie des prérequis, priorisation, planification adaptative contrainte par le temps réellement disponible (avertissement explicite en cas de couverture incomplète), 5 phases pédagogiques (Comprendre, Apprendre, S'entraîner, Consolider, Simuler).
- **Parcours** — timeline verticale à nœuds (verrouillé / disponible / en cours / terminé / maîtrisé), déblocage par seuil de maîtrise, reprise instantanée.
- **Exercices interactifs** — moteur d'exercices indépendant de l'IA : QCM simple/multiple, questions ouvertes, textes à trous, associations, classements, flashcards, vrai/faux justifié, etc. Correction différenciant partiel/incorrect, avec éléments manquants et explication pédagogique.
- **Répétition espacée** — modèle inspiré FSRS/Anki : une réponse aidée ne compte pas comme une maîtrise autonome (série autonome + score requis).
- **Statistiques** — maîtrise par notion, historique des sessions, estimation de note sur 20 avec intervalle d'incertitude et niveau de confiance (jamais présentée comme une garantie).
- **Mes erreurs** — espace centralisé de remédiation : classification en 6 types, 3 validations autonomes requises avant résolution, priorisation des récurrentes.
- **Gamification** — XP, niveaux, objectifs quotidiens, séries ; récompense la maîtrise, pas le temps passé.
- **Abonnements** — Free / Plus (2,99 €) / Premium (7,99 €) via entitlements serveur, architecture compatible RevenueCat (StoreKit / Play Billing). Aucun paiement simulé.

## Stack

React Native · Expo (expo-router) · TypeScript strict · Reanimated · React Hook Form + Zod · TanStack Query · Zustand · Supabase (PostgreSQL, Auth, Storage, RLS, Edge Functions) · LLM provider-agnostic (Mistral / OpenAI / Anthropic) · Vitest.

## Démarrage

```bash
npm install
cp .env.example .env          # renseigner EXPO_PUBLIC_SUPABASE_URL et EXPO_PUBLIC_SUPABASE_ANON_KEY
npx expo start
```

Backend :

```bash
supabase link --project-ref <ref>
supabase db push              # applique supabase/migrations/
supabase functions serve      # en local ; déploiement : supabase functions deploy <name>
supabase secrets set AI_PROVIDER_PRIMARY=mistral MISTRAL_API_KEY=...
```

Les clés de modèles de langage vivent uniquement côté Edge Functions ; le bundle mobile n'expose que l'URL et la clé anon Supabase, protégée par RLS.

## Scripts

| Commande | Description |
|---|---|
| `npm run start` | Expo dev server |
| `npm run typecheck` | TypeScript strict (`tsc --noEmit`) |
| `npm run test` | Tests unitaires (Vitest) |

## Architecture

Voir [docs/architecture.md](docs/architecture.md) et [docs/api.md](docs/api.md).

- `src/domain/` — logique métier pure et testable (FSRS, planificateur, correction, XP, estimation de note, taxonomie d'erreurs, assemblage de parcours) : aucune dépendance à React ou Supabase.
- `src/services/` — accès données Supabase.
- `src/features/` — écrans et composants par domaine fonctionnel.
- `src/app/` — routing expo-router (5 onglets + parcours, activité, erreurs, abonnement).
- `src/theme/` — design tokens centralisés (couleurs, typographie Inter, espacements 4 px, rayons 12–18 px).
- `supabase/migrations/` — schéma PostgreSQL (24 tables), RLS owner-only, fonctions `add_xp` et `delete_my_data`.
- `supabase/functions/` — Edge Functions IA (analyse de document, génération d'exercices, passerelle LLM multi-provider avec cache).

## Qualité

```bash
npm run typecheck   # 0 erreur
npm run test        # 45 tests unitaires (domaine métier)
```

Les statistiques sont calculées exclusivement à partir des tentatives enregistrées ; aucune donnée fictive en production. L'estimation de note est fournie avec un intervalle et un niveau de confiance, et n'est jamais présentée comme un résultat garanti.
