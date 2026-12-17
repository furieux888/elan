# Élan – ton coach sportif de poche

Application web installable (PWA), en français, pensée pour le téléphone.
Sans compte, sans serveur : toutes les données restent sur l’appareil (IndexedDB) et l’appli fonctionne hors connexion.

## Ce que fait l’appli

- **Démarrage** : prénom, objectif, niveau, matériel, jours par semaine → programme personnalisé.
- **Accueil** : séance du jour, série de jours actifs (les repos prévus ne la cassent pas), résumé de la semaine, défi du jour, niveau.
- **Exercices** : 108 exercices avec muscles, niveau, matériel, consignes et erreurs fréquentes ; recherche et filtres.
- **Séances** : planning de la semaine modifiable, séances du programme, séances perso (créer, modifier, dupliquer, supprimer).
- **Mode séance** : plein écran, séries, répétitions, charges, chrono de repos (son + vibration), pause, reprise si on quitte l’appli.
- **Cardio** : chronomètre, minuteur HIIT/Tabata, saisie manuelle (distance + durée, allure calculée).
- **Progrès** : calendrier, graphiques sur 8 semaines, courbe par exercice, records personnels, historique.
- **Motivation** : points, niveaux, 23 badges, défis de 30 jours progressifs.
- **Réglages** : thème sombre/clair/auto, kg/lb, sons, vibrations, export/import des données, remise à zéro.
- **Sécurité** : échauffement et retour au calme dans chaque séance, progression graduelle, rappels « douleur = stop ».

## Lancer l’appli sur ton ordinateur

Il faut [Node.js](https://nodejs.org) version 20.19 ou plus récente (22 conseillée).

```bash
npm install        # une seule fois : installe les dépendances
npm run dev        # lance l’appli → ouvre l’adresse affichée (http://localhost:5173)
```

Pour l’essayer sur ton téléphone pendant le développement (même Wi-Fi) : `npm run dev -- --host`, puis ouvre sur le téléphone l’adresse « Network » affichée.

Autres commandes :

```bash
npm test           # tests automatiques
npm run build      # version finale optimisée, dans le dossier dist/
npm run preview    # tester la version finale en local (http://localhost:4173)
```

## Mettre l’appli en ligne

L’appli est un simple site statique : il suffit d’héberger le dossier `dist/` (créé par `npm run build`).
Elle doit être servie en **HTTPS** pour être installable et marcher hors connexion (tous les hébergeurs ci-dessous le font).

**Option 1 – Netlify (le plus simple, sans ligne de commande)**
1. `npm run build`
2. Va sur https://app.netlify.com/drop, connecte-toi (compte gratuit).
3. Glisse-dépose le dossier `dist` : tu obtiens une adresse en `https://….netlify.app`.

**Option 2 – GitHub Pages (mise à jour automatique)**
1. Mets ce dossier dans un dépôt GitHub (branche `main`).
2. À chaque envoi (`git push`), le fichier `.github/workflows/deploy.yml` lance les tests, construit l’appli
   et la publie sur la branche `gh-pages`.
3. Si le site n’apparaît pas : *Settings → Pages → Source : Deploy from a branch → gh-pages*.
   Adresse : `https://<ton-pseudo>.github.io/<nom-du-depot>/` (ici https://furieux888.github.io/elan/).

**Option 3 – Vercel**
Importe le dépôt sur https://vercel.com/new : Vite est détecté tout seul (commande `npm run build`, dossier `dist`).

L’appli fonctionne aussi dans un sous-dossier (chemins relatifs et navigation par `#`).

## L’installer sur ton téléphone

Ouvre l’adresse en ligne (HTTPS) sur le téléphone :

- **iPhone / iPad** : dans **Safari**, touche le bouton **Partager** (carré avec une flèche) → **Sur l’écran d’accueil** → **Ajouter**.
- **Android** : dans **Chrome**, menu **⋮** → **Installer l’application** (ou **Ajouter à l’écran d’accueil**).

L’icône Élan apparaît alors comme une vraie appli, en plein écran. Après la première ouverture, elle marche sans réseau.
Les mises à jour se font toutes seules à l’ouverture suivante quand une nouvelle version est en ligne.

**Tes données** sont liées au navigateur du téléphone. Pour changer d’appareil ou par précaution :
*Profil → Réglages → Exporter mes données*, puis *Importer une sauvegarde* sur l’autre appareil.
Sur iPhone, les vibrations ne sont pas disponibles dans les applis web, et le bouton silencieux coupe les sons.

## Technique

React 19, TypeScript, Vite, Tailwind CSS 4, vite-plugin-pwa (service worker Workbox), IndexedDB (`idb`), React Router (HashRouter), Vitest.

```
src/
  data/exercises.ts     base d’exercices
  lib/                  logique : générateur de programme, séance, cardio, records, motivation, stockage
  components/           interface réutilisable (boutons, graphiques, calendrier…)
  pages/                écrans
```

> Élan donne des conseils généraux et ne remplace pas un avis médical. En cas de douleur, arrête l’exercice et consulte un professionnel de santé.
