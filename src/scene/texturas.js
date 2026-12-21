import * as THREE from 'three';

/** Texturas generadas con canvas: no dependen de archivos externos. */

function lienzo(ancho, alto = ancho) {
  const c = document.createElement('canvas');
  c.width = ancho;
  c.height = alto;
  return [c, c.getContext('2d')];
}

function aTextura(canvas, { srgb = true } = {}) {
  const t = new THREE.CanvasTexture(canvas);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Degradado radial (sombras de contacto, halos). */
export function texturaRadial(paradas, tam = 256) {
  const [c, g] = lienzo(tam);
  const grad = g.createRadialGradient(tam / 2, tam / 2, 0, tam / 2, tam / 2, tam / 2);
  for (const [pos, color] of paradas) grad.addColorStop(pos, color);
  g.fillStyle = grad;
  g.fillRect(0, 0, tam, tam);
  return aTextura(c);
}

/** Degradado vertical de opacidad (conos de luz, columnas). Arriba = opaco. */
export function texturaVertical(paradas, alto = 256) {
  const [c, g] = lienzo(4, alto);
  const grad = g.createLinearGradient(0, 0, 0, alto);
  for (const [pos, color] of paradas) grad.addColorStop(pos, color);
  g.fillStyle = grad;
  g.fillRect(0, 0, 4, alto);
  return aTextura(c, { srgb: false });
}

/** Punto suave para partículas. */
export function texturaPunto() {
  return texturaRadial([
    [0, 'rgba(255,255,255,1)'],
    [0.25, 'rgba(255,255,255,0.85)'],
    [1, 'rgba(255,255,255,0)'],
  ], 64);
}

/** Piso tipo escenario: anillos concéntricos y líneas radiales que se desvanecen. */
export function texturaEscenario(colorA = '#4fc9f0', colorB = '#6b9ae0') {
  const tam = 1024;
  const [c, g] = lienzo(tam);
  const cx = tam / 2;
  g.translate(cx, cx);

  // Líneas radiales
  g.strokeStyle = 'rgba(80,130,200,0.13)';
  g.lineWidth = 1.5;
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    g.beginPath();
    g.moveTo(Math.cos(a) * 90, Math.sin(a) * 90);
    g.lineTo(Math.cos(a) * cx, Math.sin(a) * cx);
    g.stroke();
  }
  // Anillos
  for (let r = 60; r < cx; r += 52) {
    g.strokeStyle = `rgba(80,130,200,${0.2 - (r / cx) * 0.12})`;
    g.lineWidth = 2;
    g.beginPath();
    g.arc(0, 0, r, 0, Math.PI * 2);
    g.stroke();
  }
  // Anillos de acento
  const acento = (r, color, ancho, alfa) => {
    g.strokeStyle = color;
    g.globalAlpha = alfa;
    g.lineWidth = ancho;
    g.beginPath();
    g.arc(0, 0, r, 0, Math.PI * 2);
    g.stroke();
    g.globalAlpha = 1;
  };
  acento(118, colorA, 4, 0.7);
  acento(cx - 18, colorB, 3, 0.45);

  // Desvanecer hacia el borde
  g.globalCompositeOperation = 'destination-in';
  const fade = g.createRadialGradient(0, 0, 0, 0, 0, cx);
  fade.addColorStop(0, 'rgba(0,0,0,1)');
  fade.addColorStop(0.75, 'rgba(0,0,0,0.9)');
  fade.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = fade;
  g.fillRect(-cx, -cx, tam, tam);
  return aTextura(c);
}

function rectRedondeado(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

function ajustarFuente(g, texto, peso, maxTam, maxAncho) {
  let tam = maxTam;
  do {
    g.font = `${peso} ${tam}px "Space Grotesk", system-ui, sans-serif`;
    if (g.measureText(texto).width <= maxAncho) break;
    tam -= 4;
  } while (tam > 20);
  return tam;
}

/** Etiqueta flotante sobre cada vitrina. */
export function texturaEtiqueta(titulo, subtitulo, color) {
  const [c, g] = lienzo(1024, 256);
  g.shadowColor = 'rgba(40,70,120,0.25)';
  g.shadowBlur = 18;
  g.shadowOffsetY = 6;
  g.fillStyle = 'rgba(255,255,255,0.95)';
  rectRedondeado(g, 20, 24, 984, 196, 98);
  g.fill();
  g.shadowColor = 'transparent';
  g.strokeStyle = color;
  g.lineWidth = 6;
  g.stroke();

  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = '#16233a';
  ajustarFuente(g, titulo, 700, 84, 860);
  g.fillText(titulo, 512, 108);

  g.fillStyle = color;
  ajustarFuente(g, subtitulo, 600, 36, 820);
  if ('letterSpacing' in g) g.letterSpacing = '6px';
  g.fillText(subtitulo, 512, 176);
  return aTextura(c);
}

/** Número del proyecto en el frente del pedestal. */
export function texturaNumero(numero, color) {
  const [c, g] = lienzo(256);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = '700 120px "Space Grotesk", system-ui, sans-serif';
  g.lineWidth = 5;
  g.strokeStyle = color;
  g.strokeText(numero, 128, 120);
  g.font = '600 26px "Space Grotesk", system-ui, sans-serif';
  if ('letterSpacing' in g) g.letterSpacing = '5px';
  g.fillStyle = 'rgba(70,90,120,0.75)';
  g.fillText('PROYECTO', 128, 208);
  return aTextura(c);
}

/** Texto grande y tenue de fondo (marca del laboratorio). */
export function texturaMarca(texto) {
  const [c, g] = lienzo(2048, 256);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  if ('letterSpacing' in g) g.letterSpacing = '28px';
  ajustarFuente(g, texto, 700, 170, 1960);
  const grad = g.createLinearGradient(0, 0, 2048, 0);
  grad.addColorStop(0, 'rgba(107,154,224,0.0)');
  grad.addColorStop(0.2, 'rgba(107,154,224,1)');
  grad.addColorStop(0.8, 'rgba(79,201,240,1)');
  grad.addColorStop(1, 'rgba(79,201,240,0.0)');
  g.fillStyle = grad;
  g.fillText(texto, 1024, 136);
  return aTextura(c);
}

/** Paneles de pared del laboratorio (se repite horizontalmente). */
export function texturaPared() {
  const [c, g] = lienzo(512, 1024);
  const fondo = g.createLinearGradient(0, 0, 0, 1024);
  fondo.addColorStop(0, '#dfe6ef');
  fondo.addColorStop(0.5, '#eef2f7');
  fondo.addColorStop(1, '#e4eaf2');
  g.fillStyle = fondo;
  g.fillRect(0, 0, 512, 1024);
  // Juntas entre paneles
  g.fillStyle = 'rgba(120,140,170,0.35)';
  g.fillRect(0, 0, 4, 1024);
  g.fillRect(0, 300, 512, 3);
  g.fillRect(0, 760, 512, 3);
  // Panel redondeado (ventana / módulo)
  g.strokeStyle = 'rgba(120,140,170,0.35)';
  g.lineWidth = 4;
  rectRedondeado(g, 70, 360, 372, 330, 40);
  g.stroke();
  g.fillStyle = 'rgba(255,255,255,0.45)';
  g.fill();
  // Tira de luz
  const luz = g.createLinearGradient(0, 0, 512, 0);
  luz.addColorStop(0, 'rgba(120,220,255,0)');
  luz.addColorStop(0.15, 'rgba(120,220,255,0.95)');
  luz.addColorStop(0.85, 'rgba(120,220,255,0.95)');
  luz.addColorStop(1, 'rgba(120,220,255,0)');
  g.fillStyle = luz;
  g.fillRect(0, 250, 512, 12);
  g.fillRect(90, 700, 332, 8);
  return aTextura(c);
}
