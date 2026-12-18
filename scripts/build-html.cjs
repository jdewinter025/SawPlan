// Assemble src/index.html et src/app.js à partir des sources de parts/.
const fs = require('fs'), path = require('path');
const R = p => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
const W = (p, s) => fs.writeFileSync(path.join(__dirname, '..', p), s);

const head = R('parts/p0-head.html')
  .split('\n')
  .filter(l => !l.includes('fonts.googleapis.com') && !l.includes('claude:viewport-fit-sides'))
  .join('\n');
const CSP = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self' blob: data:";

// p4 contient le démarrage : il doit venir en dernier.
W('src/app.js', ['parts/p2.js', 'parts/p3.js', 'parts/p5-labels.js', 'parts/p4.js'].map(R).join('\n'));
W('src/index.html', `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="${CSP}">
<link rel="stylesheet" href="fonts/fonts.css">
${head}
</head>
<body>
${R('parts/p1-body.html')}
<script src="xlsx.full.min.js"></script>
<script src="app.js"></script>
</body>
</html>
`);
console.log('src/index.html et src/app.js générés');
