# Novia

Application mobile EdTech de révision scolaire intelligente. Novia importe les cours, les structure avec une IA côté serveur et construit des parcours personnalisés jusqu’au contrôle.

## Fonctionnalités

- **Mes parcours** — quatre onglets principaux, progression réelle, reprise des exercices et six niveaux : Comprendre, Apprentissage, S’exercer, Approfondissement, Bilan de connaissances, Contrôle blanc.
- **Mes matières** — création de matières avec difficulté professeur, rapport personnel et commentaire ; organisation des chapitres, leçons et documents.
- **Cours et import** — caméra, galerie, PDF et documents multiples dans un panneau inférieur, retrait avant envoi, upload sécurisé et analyse asynchrone Supabase.
- **Exercices** — QCM, réponses ouvertes, associations, classements, cartes mémoire et correction pédagogique ; réponses et position persistées localement pour reprise.
- **Hors connexion** — cache local des documents, retranscriptions, matières et parcours déjà synchronisés, purgé à la déconnexion.
- **Statistiques** — maîtrise, temps et résultats calculés uniquement à partir des tentatives et sessions enregistrées.
- **Progression** — série quotidienne, 30 rangs, badges et solde de Novas adossés aux données serveur.
- **Compte** — onboarding persisté, authentification e-mail et OAuth Google/Apple via Supabase, centre de notifications, paramètres et thème clair/sombre/système.
- **Abonnements** — GRATUIT, PRO (2,99 €/mois) et PREMIUM (7,99 €/mois), avec entitlements serveur. Les paiements non configurés sont explicitement signalés et jamais simulés.

## Stack

React Native · Expo · expo-router · TypeScript strict · Reanimated · React Hook Form + Zod · TanStack Query · Zustand · Supabase (PostgreSQL, Auth, Storage, RLS, Edge Functions) · LLM provider-agnostic · Vitest.

## Démarrage rapide

### Navigateur

```bash
npm ci
cp .env.example .env
npm run web
```

Dans `.env`, renseigne `EXPO_PUBLIC_SUPABASE_URL` et `EXPO_PUBLIC_SUPABASE_ANON_KEY`, puis ouvre l’adresse locale affichée par Expo. La commande équivalente est `npx expo start --web`.

### Mobile

```bash
npm ci
npm run android
# ou
npm run ios
```

Les clés de modèles de langage restent uniquement dans les Edge Functions.

Backend :

```bash
supabase link --project-ref <ref>
supabase db push
supabase functions serve
supabase secrets set AI_PROVIDER_PRIMARY=mistral MISTRAL_API_KEY=...
```

Applique les migrations dans l’ordre, notamment `0002_novia_spec.sql` pour les champs Novia, les six phases, les notifications et les Novas. Active Google et Apple dans le dashboard Supabase Auth pour les boutons OAuth correspondants.

## Scripts

| Commande | Vérification |
|---|---|
| `npm run typecheck` | TypeScript strict |
| `npm test` | Tests unitaires Vitest |
| `npm run start` | Expo dev server |
| `npm run web` | Expo Web dev server |
| `npm run export:web` | Build de vérification Expo Web |

## Architecture

- `src/domain/` — logique métier pure et testable.
- `src/services/` — accès typé à Supabase, Storage, Edge Functions et préférences locales.
- `src/features/` — moteur d’exercices.
- `src/app/` — navigation expo-router.
- `src/theme/` — palette Novia claire/sombre, typographie Inter, grille 4 px et rayons.
- `supabase/migrations/` — schéma, RLS owner-only et fonctions serveur.
- `supabase/functions/` — analyse de documents et génération d’exercices.

## Configuration externe requise

- Supabase Auth, Storage et Edge Functions doivent être configurés pour les données et l’IA.
- Les providers Google/Apple doivent être activés dans Supabase Auth. Pour le web, ajoute aussi l’URL locale d’Expo et ton domaine aux URLs de redirection autorisées.
- StoreKit/Play Billing ou RevenueCat doit être connecté côté serveur pour les achats ; l’interface n’active aucun droit sans confirmation du paiement.
- Aucun secret ne doit être publié dans GitHub.

Les statistiques ne contiennent aucune donnée fictive. Les fonctionnalités dont le service externe n’est pas configuré affichent leur indisponibilité plutôt que de simuler leur succès.
