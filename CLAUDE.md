# Darts Counter — contexte pour Claude Code

Appli web mobile (iPhone + Android) qui compte les points de fléchettes, avec détection automatique par caméra (expérimentale). Un seul fichier : `index.html` (HTML + CSS + JS, aucune dépendance, aucun build).

## Lancer / tester
- Ouvrir `index.html` dans un navigateur, ou `python3 -m http.server 8000` puis http://localhost:8000
- La caméra exige **https** ou **localhost**.
- Tests de la logique : `node test/logic.test.js` (extrait le `<script>` de `index.html`, aucun framework).

## Architecture de `index.html` (sections repérées par des commentaires `/* ---------- ... ---------- */`)
1. Scores sur la cible : `sc(x,y)` — coordonnées normalisées (bull = 0,0 ; bord extérieur du double = 1 ; y vers le bas) -> `{s:secteur, m:multiplicateur}`. `s=25` = bull (m=2 -> 50, m=1 -> 25), `s=0` = raté.
2. Suggestions de finish : `co(restant, fléchettesRestantes)` — minimise le nombre de fléchettes, puis la difficulté (coûts `c` intermédiaire / `f` finale dans `SH`).
3. Moteur X01 : `newG`, `thr` (bust, double out), `und` (annuler via snapshots JSON), `nxt`, `tr` (lancer + message), `eot`.
4. Profils : stockés dans `localStorage` (clé `dc_players`).
5. Vues : `vHome`, `vPlayers`, `vSetup`, `vGame`, `vModal`, rendues par `R()` (réécrit tout `#app`).
6. Cible : `fit()` + `draw()` (canvas). Un tap = un lancer. `mk` = dernier impact, `G.rt` = route de finish surlignée.
7. Caméra : **calibrage automatique** (`autoCal`, testé sur images synthétiques) : repère les anneaux rouge/vert des doubles et triples, estime l’ellipse par moments, cherche rotation (mod 36°, « 20 en haut » à ±18°), décalage et échelle sur images floutées, puis affine les 4 repères en projectif. Lancé toutes les ~1,2 s tant qu’aucun point n’est touché ; réussite si `q>=0,6`, puis passage en mode ajustement. Limites : cible entière dans l’image et rayon >= ~100 px sur 640 px de large, couleurs rouge/vert/noir/crème. Sinon, calibrage manuel (4 repères) en 2 temps (4 repères touchés, puis ajustement en glissant, avec la grille des zones tracée sur la vidéo : `ovDraw`). `foot()` estime la position du téléphone à partir de l’homographie (`cam.F`). `tick()` toutes les 200 ms : image redressée 200x200, comparaison avec la référence, `find()` = plus gros paquet de pixels changés, pointe = pixels les plus proches de `cam.F`, validée sur 2 analyses consécutives. `cam.rm=1` après chaque volée (attente du retrait). `man()` : un tap sur la cible dans les 6 s suivant une détection la remplace.

## Règles à respecter
- **Compatibilité iOS 12+** : pas de `?.`, `??`, `flex gap` sans repli (voir le bloc `@supports not (inset:0)`), pas de `inset`, pas d’événements pointer (utiliser `onclick`), pas de `dvh`.
- Pas de `alert/confirm/prompt` (confirmations dans la page).
- Échapper tout texte utilisateur avec `esc()` avant `innerHTML`.
- Texte de l’interface en français, apostrophes typographiques (’) et guillemets « ».
- Tout changement de logique -> ajouter/mettre à jour un test dans `test/logic.test.js`.

## Pistes d’amélioration (par priorité)
0. Calibrage automatique : valider sur de vraies photos de cibles (autres marques/couleurs), lancer `autoCal` hors du thread principal (Web Worker) si trop lent sur téléphone, resserrer la précision (erreur actuelle : 2 à 5 px sur un rayon de 100–150 px).
1. **Fiabiliser la caméra** (non testée en conditions réelles) : seuils (`>30` de différence, `s/len>4` de calme, blob mini 20 px), détection du retrait des fléchettes, correction « confirmer / corriger » après détection, mode debug affichant l’image redressée.
2. Mode **PWA** hors-ligne : `manifest.json`, service worker, icône.
3. Autres jeux : Cricket, Around the Clock, 301/501 par équipes.
4. Statistiques par joueur (moyenne par volée, meilleur finish, 180) enregistrées dans `localStorage`.
5. Réglage « double préféré » pour les suggestions de finish.
6. Hébergement gratuit en https : GitHub Pages, Netlify ou Cloudflare Pages.
