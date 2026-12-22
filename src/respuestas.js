import { COPIA } from './ui/envio.js';
import './respuestas.css';

// Lee la copia de respuestas que guarda la presentación en este navegador
function leer() {
  try {
    const lista = JSON.parse(localStorage.getItem(COPIA) || '[]');
    return Array.isArray(lista) ? lista : [];
  } catch {
    return [];
  }
}

const respuestas = leer();
const fechaLegible = (iso) => {
  const f = new Date(iso);
  return Number.isNaN(f.getTime()) ? '' : f.toLocaleString('es-CO', { dateStyle: 'short', timeStyle: 'short' });
};

// ---------- Resumen ----------
const porRobot = {};
for (const r of respuestas) {
  const c = (porRobot[r.robot] ??= { total: 0, Sí: 0, No: 0, Depende: 0 });
  c.total++;
  if (c[r.compraria] !== undefined) c[r.compraria]++;
}
document.getElementById('resumen').textContent = respuestas.length
  ? `${respuestas.length} respuesta${respuestas.length === 1 ? '' : 's'} · ` +
    Object.entries(porRobot)
      .map(([robot, c]) => `${robot}: ${c.total} (compraría: ${c.Sí} sí, ${c.No} no, ${c.Depende} depende)`)
      .join(' · ')
  : 'Todavía no hay respuestas en este celular.';

// ---------- Lista (la más reciente primero) ----------
const lista = document.getElementById('lista');
const el = (etiqueta, clase, texto) => {
  const n = document.createElement(etiqueta);
  if (clase) n.className = clase;
  if (texto != null) n.textContent = texto;
  return n;
};
respuestas
  .map((r, i) => [r, i + 1])
  .reverse()
  .forEach(([r, n]) => {
    const tarjeta = el('article', 'tarjeta');
    tarjeta.append(el('p', 'tarjeta__meta', `#${n} · ${r.robot ?? ''} · ${fechaLegible(r.fecha)} · ${r.origen === 'texto' ? 'escrita' : 'por voz'}`));
    const dl = el('dl');
    (r.respuestas || []).forEach((resp, i) => {
      dl.append(el('dt', null, r.preguntas?.[i] ?? `Pregunta ${i + 1}`), el('dd', null, resp || '—'));
    });
    tarjeta.append(dl);
    if (r.compraria) tarjeta.append(el('p', 'tarjeta__compra', `¿Compraría? ${r.compraria}`));
    lista.append(tarjeta);
  });

// ---------- Descargas ----------
const sello = () => new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
function descargar(contenido, tipo, nombre) {
  const url = URL.createObjectURL(new Blob([contenido], { type: tipo }));
  const a = Object.assign(document.createElement('a'), { href: url, download: nombre });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

document.getElementById('btn-json').addEventListener('click', () => {
  descargar(JSON.stringify(respuestas, null, 2), 'application/json', `respuestas-${sello()}.json`);
});

// CSV con «;» y BOM: Excel en español lo abre con tildes y columnas correctas
document.getElementById('btn-excel').addEventListener('click', () => {
  const celda = (v) => {
    let t = String(v ?? '');
    if (/^[=+\-@]/.test(t)) t = `'${t}`; // que no se lea como fórmula
    return `"${t.replace(/"/g, '""')}"`;
  };
  const preguntas = respuestas.find((r) => r.preguntas)?.preguntas ?? ['Pregunta 1', 'Pregunta 2', 'Pregunta 3'];
  const filas = [
    ['N.º', 'Fecha', 'Robot', ...preguntas, '¿Compraría? (Sí/No/Depende)', 'Origen'],
    ...respuestas.map((r, i) => [
      i + 1,
      fechaLegible(r.fecha),
      r.robot,
      ...[0, 1, 2].map((k) => r.respuestas?.[k] ?? ''),
      r.compraria,
      r.origen,
    ]),
  ];
  descargar('\ufeff' + filas.map((f) => f.map(celda).join(';')).join('\r\n'), 'text/csv;charset=utf-8', `respuestas-${sello()}.csv`);
});

if (!respuestas.length) {
  document.getElementById('btn-json').disabled = true;
  document.getElementById('btn-excel').disabled = true;
}
