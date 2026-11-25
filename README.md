# Cagnotte Famille 🧳

Application familiale (en français) pour suivre une cagnotte commune : au lieu de s'offrir des cadeaux, chacun verse ce qu'il veut sur un compte épargne, et l'argent sert à partir en voyage ensemble.

- **Accueil** : solde (versements − retraits), objectif, contributions de l'année, derniers mouvements.
- **Mouvements** : ajouter un versement (qui, montant, occasion) ou un retrait ; l'auteur ou l'admin peut supprimer.
- **Voyages** : chaque 1er du mois, Claude cherche sur le web 3 idées de voyage payables avec le solde pour toute la famille (départ Ottignies/Wavre et Kayl). Votes 👍/👎 et commentaires, pris en compte pour les idées suivantes. Bouton pour lancer une recherche à la demande (1 fois toutes les 12 h, sauf admin).
- **Famille** : membres, âges des enfants, objectif (admin), réinitialisation des codes (admin).

Connexion : chaque adulte choisit un code à 4 chiffres à sa première visite (5 erreurs → blocage 5 min).

## Stack

Next.js 16 (App Router) · Tailwind 4 · PostgreSQL (`postgres`) · Claude API (`@anthropic-ai/sdk`, outil de recherche web) · Vercel Cron.
Les tables sont créées automatiquement au premier appel ; les 8 membres sont ajoutés si la table est vide (Ricky = admin).

## Variables d'environnement

| Variable | Rôle |
|---|---|
| `DATABASE_URL` | Connexion PostgreSQL (Neon via Vercel, Supabase…) |
| `SESSION_SECRET` | Longue chaîne aléatoire pour signer les sessions |
| `ANTHROPIC_API_KEY` | Clé de l'API Claude pour les idées de voyage |
| `CRON_SECRET` | Chaîne aléatoire ; Vercel l'envoie au job mensuel |

## Déploiement sur Vercel

1. vercel.com/new → importer ce dépôt GitHub.
2. Onglet **Storage** du projet → créer une base **Neon Postgres** (gratuite) : `DATABASE_URL` est ajoutée toute seule.
3. **Settings → Environment Variables** : ajouter `SESSION_SECRET`, `ANTHROPIC_API_KEY`, `CRON_SECRET`.
4. Redéployer. Le job mensuel (`vercel.json`) tourne le 1er de chaque mois à 7 h UTC.

## Développement

```bash
npm install
DATABASE_URL=postgres://... SESSION_SECRET=dev-secret-123456 npm run dev
```
