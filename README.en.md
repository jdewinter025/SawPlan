# SawPlan

**Panel cutting optimisation for joinery and cabinet making** — free and open-source Windows desktop application
(GPL-3.0).

*[Version française](README.md)*

SawPlan works out how to cut your parts from stock sheets (melamine, plywood, MDF, veneered boards…) with as little
waste as possible, using **guillotine cuts** that can be made on a panel saw or a sliding table saw. It prints the
cutting plan for the workshop and the part labels.

> The user interface is in **French** (the language of the workshop it was built for).

- Manual entry, copy-paste from Excel, or **Excel / CSV file import**.
- Several cut lists in one job (one cabinet or one file = one list A, B, C…), sharing the same sheets.
- Saw kerf, edge trimming, reusable offcuts dimensioned on the plan.
- **Grain direction**: on a grained sheet, parts with the grain box ticked are never rotated.
- **Grain matching**: the fronts of one cabinet column can be cut end to end from the same strip.
- **Edge banding** counted per part and in metres per material.
- A4 PDF cutting plan (page 1 = the cut list in large print, easy to read in the workshop).
- **Labels** on A4 label sheets or a label printer, with part mark, dimensions, list, material and edge-banding
  diagram.
- Works offline: no data ever leaves the computer.

## Screenshots

Stock sheets, cutting settings and cut list:

![SawPlan main screen](docs/captures/ecran-principal.png)

Optimisation result:

![Cutting plan summary](docs/captures/resume-du-plan.png)

![Cutting plan of one sheet](docs/captures/plan-panneau.png)

Label editor:

![Label editor](docs/captures/etiquettes.png)

*(Screenshots made with the sample data included in the application.)*

## Installation

### With the installer (Windows 10 / 11)

1. Download `SawPlan-Installation-x.y.z.exe` from the repository's
   [Releases](https://github.com/jdewinter025/SawPlan/releases) page.
2. Run it. It installs for the current user, without administrator rights
   (by default in `%LOCALAPPDATA%\Programs\SawPlan`), and adds a desktop shortcut.

> **Windows warning when you start the installer**: the installer is not code-signed, so Windows shows
> "Windows protected your PC" with an **unknown publisher**. To go on, click **"More info"**, then **"Run anyway"**.

### From source

You need [Node.js](https://nodejs.org/) 20 or later.

```
git clone https://github.com/jdewinter025/SawPlan.git
cd SawPlan
npm install          # once
npm start            # run without installing
npm run dist         # build the Windows installer in dist/
```

From the VS Code terminal, first run `Remove-Item Env:ELECTRON_RUN_AS_NODE` (PowerShell)
or `set ELECTRON_RUN_AS_NODE=` (cmd), otherwise Electron starts in Node mode.

## Importing Excel / CSV cut lists

Use the **"Importer Excel / CSV"** button, or drag and drop the file onto the window.

**Supported formats:** `.xlsx`, `.xls`, `.xlsm`, `.ods`, `.csv`, `.txt`.

The **"Modèle Excel"** button downloads a sample file ready to fill in:

| Désignation | Longueur | Largeur | Quantité | Matériau | Fil (oui/non) | Chants longueur (0-2) | Chants largeur (0-2) | Liste |
|---|---|---|---|---|---|---|---|---|
| Côté caisson | 720 | 560 | 2 | Mélaminé blanc 19 mm | oui | 1 | 0 | |
| Porte | 716 | 397 | 2 | Chêne plaqué 19 mm | oui | 2 | 2 | |

### Recognised columns

SawPlan looks for a header row within the first 30 rows. Only **length** and **width** are required; every other
column is optional and may be in any order. Headers are matched ignoring case, accents and a trailing "(mm)".
French and English headers are both understood.

| Meaning | Recognised headers (examples) | Value |
|---|---|---|
| Length | `Length`, `Len`, `Longueur`, `L`, `Lg`, `Hauteur`, `Dim1` | mm, along the grain |
| Width | `Width`, `W`, `Largeur`, `l`, `Profondeur`, `Dim2` | mm |
| Quantity | `Qty`, `Pcs`, `Quantité`, `Qté`, `Nb`, `Nombre` | 1 if empty |
| Part name | `Name`, `Désignation`, `Nom`, `Pièce`, `Repère`, `Réf`, `Description` | text |
| Material | `Material`, `Matériau`, `Matière`, `Panneau`, `Décor`, `Essence` | text |
| Thickness | `Thickness`, `Épaisseur`, `Ép`, `Dim3` | appended to the material ("… 19 mm") |
| Grain | `Grain`, `Fil`, `Sens du fil`, `Veinage` | yes / no, oui / non, 1 / 0, x |
| Rotation | `Rotation`, `Pivot`, `Tourner` | yes = the part may be rotated (opposite of Grain) |
| Edges on length | `Chants longueur`, `Chant L` | 0, 1 or 2 |
| Edges on width | `Chants largeur`, `Chant l` | 0, 1 or 2 |
| Edges (one column) | `Chants` | total count, or letters: `L L l` = 2 lengths + 1 width |
| List | `Liste`, `List`, `Lot`, `Ouvrage` | splits the parts into lists A, B… |
| Group | `Groupe`, `Group`, `Meuble`, `Module` | appended to the part name |

Price, weight, area, supplier, customer and comment columns are ignored. When several columns have the same meaning,
**cutting sizes** win over finished sizes.

### Good to know

- **CSV**: `;`, tab or `,` separator (detected from the first line); UTF-8 or Windows-1252 (Excel "ANSI")
  encoding; decimal comma accepted (`719,5`).
- **Workbooks with several sheets**: SawPlan picks the sheet that actually contains the cut list.
- **No recognised header**: columns are read in the order name, length, width, quantity, material.
- Rows without a length, width or quantity are skipped (their number is reported).
- An **unknown material** is added to the stock sheets as 2800 × 2070 mm: check its size.
- Each imported file becomes a **list** (A, B, C…); re-importing a file with the same name **replaces only its own
  list** and keeps the edges entered by hand. Tick "Tout remplacer" (replace all) to start from scratch.
- You can also **paste** rows copied from Excel straight into the cut-list table.
- The first imported file names the job (unless a name was typed in).

## Links with other software (optional)

SawPlan accepts a cut list on the command line. If SawPlan is already open, the list is sent to the open window,
and a new send of the same document replaces its list.

```
SawPlan.exe --aleker="<list>.csv" --panneaux="<sheet sizes>.csv"
SawPlan.exe --caissons="<list>.csv"
```

- **`--aleker`**: cut list and sheet sizes written by Aleker Designer, through an Aleker optimisation configuration
  that starts SawPlan with this command line.
- **`--caissons`**: same idea for a CSV list produced by any other program. Extra optional columns:
  `Repère caisson` (part mark printed on the label), `Programmes CN` (CNC programs) and `Suite de fil`
  (`S1 · 1/2 · en bas`: fronts cut end to end from one strip, on grained sheets).

Each send is logged in `%APPDATA%\SawPlan\aleker-journal.txt`.

## Data

The current job is saved automatically on the computer, in `%APPDATA%\SawPlan` (Aide > Dossier des données).
"Enregistrer le projet" (save project) writes a `.json` copy to keep or to open on another PC. SawPlan sends nothing
over the internet.

To experiment without touching your data, set the environment variable `SAWPLAN_PROFIL=<folder>`.

## Code layout

- `parts/`: user interface and optimiser sources (edit here)
  - `p0-head.html`: styles · `p1-body.html`: screen · `p2.js`: entry, import, export
  - `p3.js`: optimisation engine (guillotine cuts) · `p5-labels.js`: label editor
  - `p4.js`: cutting plans and start-up (always assembled last)
- `scripts/build-html.cjs`: assembles `src/index.html` and `src/app.js` from `parts/` (run by `npm start` and
  `npm run dist`)
- `src/`: Excel library (SheetJS) and local fonts
- `main.js` / `preload.js`: Windows window, menus, printing, PDF export, receiving lists from other software
- `build/icon.ico`: icon (can be regenerated with `node scripts/make-icon.cjs`)

## Licence

Copyright © 2026 Jérémy De Winter

SawPlan is free software: you can redistribute it and/or modify it under the terms of the
**GNU General Public License, version 3** or (at your option) any later version. See [LICENSE](LICENSE).
It comes **without any warranty**: always check the dimensions before cutting.

Bundled third-party components and their (compatible) licences: see
[THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).

Aleker is a trademark of its owner; SawPlan is not affiliated with or endorsed by Aleker.
