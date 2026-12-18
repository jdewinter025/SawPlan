# SawPlan

**Optimisation de débit de panneaux pour la menuiserie** — application de bureau Windows, libre et gratuite (GPL-3.0).

*[English version](README.en.md)*

SawPlan calcule comment découper vos pièces dans des panneaux bruts (mélaminé, contreplaqué, MDF, panneaux plaqués…)
en perdant le moins de matière possible, avec des **coupes guillotine** réalisables à la scie à panneaux ou à la
scie à format. Il imprime le plan de coupe pour l'atelier et les étiquettes des pièces.

- Saisie à la main, copier-coller depuis Excel, ou **import de fichiers Excel / CSV**.
- Plusieurs listes dans un même chantier (un meuble ou un fichier = une liste A, B, C…), panneaux partagés.
- Trait de scie, délignage des bords, chutes réutilisables cotées sur le plan.
- **Sens du fil** : sur un panneau veiné, les pièces dont le fil est coché ne pivotent pas.
- **Fil suivi** : les façades d'une même colonne de meuble peuvent être débitées bout à bout dans une même bande.
- **Chants** à plaquer comptés par pièce et en mètres par matériau.
- Plan de coupe en PDF A4 (page 1 = liste de débit en grand, pour la lecture à l'atelier).
- **Étiquettes** sur planche A4 ou imprimante d'étiquettes, avec repère, dimensions, liste, matériau et position des chants.
- Fonctionne hors ligne : aucune donnée ne quitte l'ordinateur.

## Captures d'écran

Saisie des panneaux bruts, des réglages de coupe et de la liste de débit :

![Écran principal de SawPlan](docs/captures/ecran-principal.png)

Résultat de l'optimisation :

![Résumé du plan de coupe](docs/captures/resume-du-plan.png)

![Plan de coupe d'un panneau](docs/captures/plan-panneau.png)

Éditeur d'étiquettes :

![Éditeur d'étiquettes](docs/captures/etiquettes.png)

*(Captures faites avec les données d'exemple fournies dans le logiciel.)*

## Installation

### Avec l'installateur (Windows 10 / 11)

1. Téléchargez `SawPlan-Installation-x.y.z.exe` depuis la page
   [Releases](https://github.com/jdewinter025/SawPlan/releases) du dépôt.
2. Lancez-le. L'installation se fait pour l'utilisateur courant, sans droits administrateur
   (par défaut dans `%LOCALAPPDATA%\Programs\SawPlan`), avec un raccourci sur le bureau.

> **Avertissement de Windows au lancement de l'installateur** : l'installateur n'est pas signé, Windows affiche donc
> « Windows a protégé votre ordinateur » avec un **éditeur inconnu**. Pour continuer, cliquez sur
> **« Informations complémentaires »** puis sur **« Exécuter quand même »**.

### Depuis les sources

Il faut [Node.js](https://nodejs.org/) 20 ou plus récent.

```
git clone https://github.com/jdewinter025/SawPlan.git
cd SawPlan
npm install          # une seule fois
npm start            # lancer sans installer
npm run dist         # créer l'installateur Windows dans dist/
```

Depuis le terminal de VS Code, lancez d'abord `Remove-Item Env:ELECTRON_RUN_AS_NODE` (PowerShell)
ou `set ELECTRON_RUN_AS_NODE=` (cmd), sinon Electron démarre en mode Node.

## Import de listes Excel / CSV

Bouton **« Importer Excel / CSV »**, ou glisser-déposer le fichier sur la fenêtre.

**Formats lus :** `.xlsx`, `.xls`, `.xlsm`, `.ods`, `.csv`, `.txt`.

Le bouton **« Modèle Excel »** télécharge un fichier d'exemple prêt à remplir :

| Désignation | Longueur | Largeur | Quantité | Matériau | Fil (oui/non) | Chants longueur (0-2) | Chants largeur (0-2) | Liste |
|---|---|---|---|---|---|---|---|---|
| Côté caisson | 720 | 560 | 2 | Mélaminé blanc 19 mm | oui | 1 | 0 | |
| Porte | 716 | 397 | 2 | Chêne plaqué 19 mm | oui | 2 | 2 | |

### Colonnes reconnues

SawPlan cherche une ligne d'en-tête dans les 30 premières lignes. Seules **Longueur** et **Largeur** sont
obligatoires ; les autres colonnes sont facultatives et peuvent être dans n'importe quel ordre. Les en-têtes sont
reconnus sans tenir compte des majuscules, des accents ni d'une unité « (mm) » à la fin.

| Rôle | En-têtes reconnus (exemples) | Valeur |
|---|---|---|
| Longueur | `Longueur`, `Long.`, `L`, `Lg`, `Hauteur`, `Length`, `Dim1` | mm, dans le sens du fil |
| Largeur | `Largeur`, `Larg.`, `l`, `Profondeur`, `Width`, `W`, `Dim2` | mm |
| Quantité | `Quantité`, `Qté`, `Qty`, `Nb`, `Nombre`, `Pcs` | 1 si vide |
| Désignation | `Désignation`, `Nom`, `Pièce`, `Repère`, `Réf`, `Description`, `Name` | texte |
| Matériau | `Matériau`, `Matière`, `Panneau`, `Décor`, `Essence`, `Material` | texte |
| Épaisseur | `Épaisseur`, `Ép`, `Thickness`, `Dim3` | ajoutée au matériau (« … 19 mm ») |
| Fil | `Fil`, `Sens du fil`, `Veinage`, `Grain` | oui / non, 1 / 0, x |
| Rotation | `Rotation`, `Pivot`, `Tourner` | oui = la pièce peut pivoter (contraire de Fil) |
| Chants longueur | `Chants longueur`, `Chant L` | 0, 1 ou 2 |
| Chants largeur | `Chants largeur`, `Chant l` | 0, 1 ou 2 |
| Chants (une colonne) | `Chants` | nombre total, ou lettres : `L L l` = 2 longueurs + 1 largeur |
| Liste | `Liste`, `Lot`, `Ouvrage` | répartit les pièces en listes A, B… |
| Groupe | `Groupe`, `Meuble`, `Module` | ajouté au nom de la pièce |

Les colonnes de prix, poids, surface, fournisseur, client ou commentaire sont ignorées. Si plusieurs colonnes ont
le même rôle, les **cotes de débit** passent avant les cotes finies.

### Bon à savoir

- **CSV** : séparateur `;`, tabulation ou `,` (détecté sur la première ligne) ; encodage UTF-8 ou Windows-1252
  (ANSI d'Excel) ; virgule décimale acceptée (`719,5`).
- **Classeur à plusieurs feuilles** : SawPlan prend la feuille qui contient vraiment la liste de débit.
- **Sans en-tête** reconnu, les colonnes sont lues dans l'ordre Désignation, Longueur, Largeur, Quantité, Matériau.
- Les lignes sans longueur, largeur ou quantité sont ignorées (le nombre est signalé).
- Un **matériau inconnu** est ajouté aux panneaux bruts en 2800 × 2070 mm : vérifiez ses dimensions.
- Chaque fichier importé devient une **liste** (A, B, C…) ; réimporter un fichier du même nom **remplace seulement
  sa liste**, en gardant les chants saisis à la main. Cochez « Tout remplacer » pour repartir de zéro.
- On peut aussi **coller** directement des lignes copiées dans Excel dans le tableau de la liste de débit.
- Le premier fichier importé donne son nom au chantier (s'il n'a pas été saisi à la main).

## Liaison avec d'autres logiciels (facultatif)

SawPlan accepte une liste en ligne de commande. Si SawPlan est déjà ouvert, la liste est envoyée à la fenêtre
ouverte, et un nouvel envoi du même document remplace sa liste.

```
SawPlan.exe --aleker="<liste>.csv" --panneaux="<formats de panneaux>.csv"
SawPlan.exe --caissons="<liste>.csv"
```

- **`--aleker`** : liste de débit et formats de panneaux écrits par Aleker Designer, au moyen d'une configuration
  d'optimisation d'Aleker qui lance SawPlan avec cette ligne de commande.
- **`--caissons`** : même principe pour une liste CSV produite par un autre programme. Colonnes facultatives en plus :
  `Repère caisson` (repère de la pièce imprimé sur l'étiquette), `Programmes CN` et `Suite de fil`
  (`S1 · 1/2 · en bas` : façades débitées bout à bout dans une même bande, sur panneau veiné).

Chaque envoi est noté dans `%APPDATA%\SawPlan\aleker-journal.txt`.

## Données

Le chantier en cours est enregistré automatiquement sur l'ordinateur, dans `%APPDATA%\SawPlan`
(menu Aide > Dossier des données). « Enregistrer le projet » crée une copie `.json` à garder ou à ouvrir sur un
autre PC. SawPlan n'envoie rien sur internet.

Pour faire des essais sans toucher à vos données : variable d'environnement `SAWPLAN_PROFIL=<dossier>`.

## Organisation du code

- `parts/` : sources de l'interface et du calcul (c'est ici qu'on modifie)
  - `p0-head.html` : styles · `p1-body.html` : écran · `p2.js` : saisie, import, export
  - `p3.js` : moteur d'optimisation (coupes guillotine) · `p5-labels.js` : éditeur d'étiquettes
  - `p4.js` : plans de coupe et démarrage (toujours assemblé en dernier)
- `scripts/build-html.cjs` : assemble `src/index.html` et `src/app.js` à partir de `parts/` (lancé par `npm start`
  et `npm run dist`)
- `src/` : bibliothèque Excel (SheetJS) et polices locales
- `main.js` / `preload.js` : fenêtre Windows, menus, impression, export PDF, réception des envois
- `build/icon.ico` : icône (régénérable avec `node scripts/make-icon.cjs`)

## Licence

Copyright © 2026 Jérémy De Winter

SawPlan est un logiciel libre : vous pouvez le redistribuer et le modifier selon les termes de la
**Licence publique générale GNU (GPL), version 3** ou (à votre choix) toute version ultérieure.
Voir le fichier [LICENSE](LICENSE). Il est fourni **sans aucune garantie** : vérifiez toujours les cotes avant de
couper.

Composants inclus, sous leur propre licence (compatibles) : voir [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).

Aleker est une marque de son propriétaire ; SawPlan n'est ni affilié à Aleker ni approuvé par lui.
