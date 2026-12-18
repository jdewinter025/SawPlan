# Composants tiers / Third-party components

SawPlan — Copyright © 2026 Jérémy De Winter

SawPlan est distribué sous GPL-3.0-or-later ([LICENSE](LICENSE)). Il inclut ou utilise les composants suivants,
chacun sous sa propre licence, compatible avec la GPL-3.0.

SawPlan is distributed under GPL-3.0-or-later ([LICENSE](LICENSE)). It bundles or uses the following components,
each under its own licence, compatible with the GPL-3.0.

## Inclus dans ce dépôt / Included in this repository

| Composant / Component | Fichiers / Files | Licence | Texte / Text |
|---|---|---|---|
| SheetJS Community Edition 0.20.3 (lecture et écriture des fichiers Excel / Excel reader and writer) — © SheetJS LLC | `src/xlsx.full.min.js` | Apache-2.0 | [src/LICENSE-SheetJS.txt](src/LICENSE-SheetJS.txt) |
| Archivo — © The Archivo Project Authors | `src/fonts/Archivo-*.woff2` | SIL Open Font License 1.1 | [src/fonts/OFL-Archivo.txt](src/fonts/OFL-Archivo.txt) |
| IBM Plex Sans, IBM Plex Mono — © IBM Corp., Reserved Font Name "Plex" | `src/fonts/IBMPlex*.woff2` | SIL Open Font License 1.1 | [src/fonts/OFL-IBMPlex.txt](src/fonts/OFL-IBMPlex.txt) |

Les polices sont des œuvres séparées, simplement distribuées avec le programme ; elles restent sous OFL.
The fonts are separate works, merely distributed alongside the program; they remain under the OFL.

## Utilisés pour construire l'application / Used to build the application

Installés par `npm install`, non inclus dans ce dépôt. Installed by `npm install`, not included in this repository.

| Composant / Component | Licence | Rôle / Role |
|---|---|---|
| [Electron](https://www.electronjs.org/) (Chromium, Node.js) | MIT (+ licences de Chromium fournies avec Electron / Chromium licences shipped with Electron) | moteur de l'application, inclus dans l'installateur / application runtime, bundled in the installer |
| [electron-builder](https://www.electron.build/) | MIT | construction de l'installateur / installer build |

Les autres dépendances de construction (environ 270 paquets npm) sont sous licences permissives : MIT, ISC,
BSD-2-Clause, BSD-3-Clause, Apache-2.0, BlueOak-1.0.0, 0BSD, Python-2.0, WTFPL, CC0-1.0.
The other build dependencies (about 270 npm packages) are under permissive licences (listed above).
