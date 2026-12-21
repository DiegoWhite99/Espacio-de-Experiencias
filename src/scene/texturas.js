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

