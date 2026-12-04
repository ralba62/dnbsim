# DNBsim — simulateur du brevet

Estimation de la note au Diplôme national du brevet (règles de la session 2026) :
- **Mon estimation** : l'élève saisit ses moyennes annuelles de 3e et, s'il les a, ses notes d'épreuves ; les épreuves manquantes sont estimées à partir des moyennes.
- **Mode classe** : l'enseignant importe un CSV (export Pronote ou tableur) et obtient l'estimation de toute la classe, exportable en CSV.

Aucune donnée n'est envoyée : tout est calculé dans le navigateur. Les notes de l'élève sont gardées dans le stockage local de son appareil.

## Fichiers

| Fichier | Rôle |
|---|---|
| `index.html` | La page |
| `css/style.css` | La mise en forme (et l'impression) |
| `js/regles-dnb.js` | **Les règles officielles** : matières, coefficients, bonus, mentions. Seul fichier à modifier si le règlement change. |
| `js/calcul.js` | Les calculs (sans lien avec la page) |
| `js/app.js` | L'espace élève |
| `js/classe.js` | Le mode classe |
| `exemple-classe.csv` | Fichier d'exemple pour le mode classe |

## Règles appliquées

- Contrôle continu (40 %) : moyenne des moyennes annuelles de toutes les matières obligatoires, même coefficient, arrondies au centième supérieur. Dispenses possibles : EPS et LV2 seulement.
- Bonus : les points au-dessus de 10 de la meilleure moyenne d'enseignement facultatif (latin, chant choral…) s'ajoutent à la somme des moyennes ; le contrôle continu reste plafonné à 20.
- Épreuves (60 %) : français ×2, mathématiques ×2, histoire-géographie ×1,5, EMC ×0,5, sciences ×2 (2 disciplines sur 3), oral ×2.
- Admis à 10 ; mentions AB 12, B 14, TB 16, félicitations 18.
- La section sportive n'est pas un enseignement obligatoire : elle ne compte pas (réglage `sectionSportiveCompte` dans `regles-dnb.js`).

Sources : [Éduscol](https://eduscol.education.gouv.fr/5604/modalites-d-attribution-du-diplome-national-du-brevet), [note de service du 2 septembre 2025](https://www.education.gouv.fr/bo/2025/Hebdo33/MENE2515977N).

## Mettre à jour

Modifier les fichiers, puis dans ce dossier : `git commit -am "…"` et `git push`. GitHub Pages republie en une minute.

R. Alba — Collège Jean Jaurès, Aire-sur-la-Lys
