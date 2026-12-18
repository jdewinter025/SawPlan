// Télécharge une fois les polices (Google Fonts) pour un fonctionnement hors ligne.
const fs = require('fs'), path = require('path');
const OUT = path.join(__dirname, '..', 'src', 'fonts');
const URL = 'https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@75..100,500..800&family=IBM+Plex+Sans:wght@400;500;600&family=IBM+Plex+Mono:wght@400;500&display=swap';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';
(async () => {
  const css = await (await fetch(URL, { headers: { 'User-Agent': UA } })).text();
  const blocks = css.split(/(?=\/\* [a-z-]+ \*\/)/).filter(b => /^\/\* (latin|latin-ext) \*\//.test(b));
  let out = '', n = 0;
  for (let b of blocks) {
    const fam = (b.match(/font-family: '([^']+)'/) || [])[1].replace(/\s+/g, '');
    const wt = ((b.match(/font-weight: ([^;]+);/) || [])[1] || '').replace(/\s+/g, '-');
    const sub = b.match(/^\/\* ([a-z-]+) \*\//)[1];
    const url = b.match(/url\((https:[^)]+)\)/)[1];
    const name = `${fam}-${wt}-${sub}.woff2`;
    if (!fs.existsSync(path.join(OUT, name))) fs.writeFileSync(path.join(OUT, name), Buffer.from(await (await fetch(url)).arrayBuffer()));
    out += b.replace(url, name); n++;
  }
  fs.writeFileSync(path.join(OUT, 'fonts.css'), out);
  console.log(n, 'faces');
})();
