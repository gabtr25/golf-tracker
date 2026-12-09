# Mon carnet de golf

Carnet de parties de golf, hors ligne, pensé pour entrer des cartes de pointage papier après la saison.

## Commandes

```bash
npm install
npm run dev      # http://localhost:5173 — bouton « Charger des données de démo » dans Réglages
npm test         # tests Vitest (score, clavier, données, sauvegarde)
npm run build    # version de production dans dist/
```

## Architecture

- `src/data/db.ts` — modèle de données + base Dexie (importée seulement par le repository)
- `src/data/repository.ts` — interface `Repository` + implémentation Dexie (point d'accès unique, remplaçable par une synchro)
- `src/data/backup.ts` — format et validation des sauvegardes JSON
- `src/data/demo.ts` — données de démo (dev seulement, exclues du build)
- `src/lib/scoring.ts` — calculs de score purs (testés)
- `src/lib/cellKeys.ts` — logique clavier de la carte (testée)
- `src/lib/stats.ts` — statistiques pures (KPI, séries, par trou, parcours), testées
- `src/lib/format.ts` — dates et nombres fr-CA
- `src/pages/Stats.tsx`, `src/pages/CourseStats.tsx` + `src/components/charts/` — Statistiques (Recharts, chargées à la demande)
- `src/lib/badges.ts` — badges calculés à partir des parties (testés) ; seuls les badges « vus » sont stockés
- `src/lib/wrapped.ts`, `src/pages/Wrapped.tsx`, `src/components/WrappedStory.tsx` — Bilan de saison (mode story)
- `src/config.ts` — fenêtre de la carte du bilan, km par trou
- `src/i18n/fr.ts` — tous les textes de l'interface
- `src/components/`, `src/pages/` — interface React
- `src/components/UpdateBanner.tsx`, `src/lib/pwa.ts` — service worker, mises à jour, installation
- `src/components/ErrorBoundary.tsx` — écran d'erreur rassurant

## Déploiement (GitHub Pages)

`base: './'` + `HashRouter` : le contenu de `dist/` fonctionne tel quel dans n'importe quel sous-dossier.

Le workflow `.github/workflows/deploy.yml` teste, construit et publie `dist/` à chaque push sur `main`
(Settings → Pages → Source : « GitHub Actions »).

## Application installable (PWA)

- `vite-plugin-pwa` (Workbox, `registerType: 'prompt'`) : tout est mis en cache, l'application fonctionne hors ligne.
- Nouvelle version : bandeau « Nouvelle version disponible » ; jamais affiché pendant la saisie d'une partie.
- Icônes : `npm run icons` régénère `public/*.png` et `public/favicon.svg` à partir de `assets/icon-artwork.svg`.
- Version affichée dans Réglages : champ `version` de `package.json` (augmente-le avant chaque déploiement).
