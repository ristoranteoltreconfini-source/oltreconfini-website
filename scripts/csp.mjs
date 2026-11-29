// Ricalcola gli hash sha256 degli script inline nella Content-Security-Policy di ogni pagina in public/.
// Da eseguire dopo ogni modifica a uno <script> inline:  npm run csp
// Regola: si aggiungono gli hash degli script inline attuali e si tolgono quelli della versione precedente (ultimo commit git);
// gli altri hash già presenti restano com'erano.
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, relative } from 'node:path';
import { execFileSync } from 'node:child_process';

const pagine = d => readdirSync(d).flatMap(n => { const p = join(d, n); return statSync(p).isDirectory() ? pagine(p) : p.endsWith('.html') ? [p] : []; });
const hash = s => "'sha256-" + createHash('sha256').update(s, 'utf8').digest('base64') + "'";
let cambiate = 0;
for (const f of pagine(new URL('../public', import.meta.url).pathname)) {
  const s = readFileSync(f, 'utf8'), m = s.match(/script-src 'self' ((?:'sha256-[^']+' ?)+)/);
  if (!m) continue;
  const vecchi = m[1].trim().split(/\s+/);
  const inline = t => [...t.matchAll(/<script(?![^>]*\b(?:src|type)=)[^>]*>([\s\S]*?)<\/script>/g)].map(x => hash(x[1]));
  const nuovi = inline(s);
  let prima = []; try { prima = inline(execFileSync('git', ['show', 'HEAD:' + relative(process.cwd(), f)], { encoding: 'utf8', maxBuffer: 1 << 26 })); } catch (e) {}
  const lista = [...new Set([...nuovi, ...vecchi.filter(h => !prima.includes(h) || nuovi.includes(h))])].join(' ') + ' ';
  const uguali = (a, b) => a.length === b.length && a.every(x => b.includes(x));
  if (!uguali(lista.trim().split(/\s+/), vecchi)) { writeFileSync(f, s.replace(m[1], lista)); cambiate++; console.log('aggiornata', f.replace(/.*public/, 'public')); }
}
console.log(cambiate ? `${cambiate} pagine aggiornate` : 'CSP già a posto');
