// Política de seguridad de contenido (CSP) de la web construida (docs/): la pone scripts/construir.py.
// Comprueba que está en las dos versiones, que no deja cargar nada de fuera y que cada <script> en línea
// está autorizado por su huella SHA-256 (si se cambia un script sin reconstruir, falla).
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const DOCS = path.join(__dirname, '..', '..', 'docs');
const leer = (f) => fs.readFileSync(path.join(DOCS, f), 'utf8');
const csp = (html) => {
  const m = html.match(/<meta http-equiv="Content-Security-Policy" content="([^"]+)">/);
  assert.ok(m, 'falta la CSP');
  return Object.fromEntries(m[1].split(/;\s*/).map((d) => { const [k, ...v] = d.split(' '); return [k, v]; }));
};
const huellas = (html) => [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)]
  .map((m) => "'sha256-" + crypto.createHash('sha256').update(m[1], 'utf8').digest('base64') + "'");

for (const [archivo, solo] of [['index.html', false], ['manual-elecciones-facuso.html', true]]) {
  test('CSP de ' + archivo, () => {
    const html = leer(archivo);
    const p = csp(html);
    assert.ok(html.indexOf('Content-Security-Policy') < html.indexOf('<script'), 'la CSP va antes del primer script');
    const h = huellas(html);
    assert.ok(h.length >= (solo ? 5 : 1), 'scripts en línea: ' + h.length);
    assert.deepStrictEqual(p['script-src'].filter((x) => x.startsWith("'sha256-")).sort(), h.sort());
    assert.ok(!p['script-src'].includes("'unsafe-inline'") && !p['script-src'].includes("'unsafe-eval'"));
    assert.deepStrictEqual(p['default-src'], [solo ? "'none'" : "'self'"]);
    assert.deepStrictEqual(p['object-src'], ["'none'"]);
    assert.deepStrictEqual(p['base-uri'], ["'none'"]);
    Object.values(p).flat().forEach((v) => assert.ok(!/^https?:|^\*$/.test(v), 'sin orígenes externos: ' + v));
  });
}
