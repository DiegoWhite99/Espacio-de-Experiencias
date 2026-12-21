/**
 * Publica el sitio en GitHub Pages: compila y sube la carpeta dist/ a la rama gh-pages.
 * Uso: npm run publicar
 */
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const correr = (cmd, opciones = {}) => execSync(cmd, { stdio: 'inherit', ...opciones });
const leer = (cmd, opciones = {}) => execSync(cmd, opciones).toString().trim();

correr('npm run build');
fs.writeFileSync(path.resolve('dist/.nojekyll'), '');

// Arma un commit con el contenido de dist/ sin tocar tu rama de trabajo
const indice = path.resolve(leer('git rev-parse --git-dir'), 'indice-publicar');
const env = { ...process.env, GIT_INDEX_FILE: indice };
try {
  correr('git --work-tree=dist add --all --force .', { env });
  const arbol = leer('git write-tree', { env });
  const origen = leer('git rev-parse --short HEAD');
  const commit = leer(`git commit-tree ${arbol} -m "Publicar sitio (desde ${origen})"`);
  correr(`git push --force origin ${commit}:refs/heads/gh-pages`);
  console.log('\n✔ Publicado. GitHub Pages se actualiza en 1–2 minutos.');
} finally {
  fs.rmSync(indice, { force: true });
}
