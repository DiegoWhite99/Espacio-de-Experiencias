import * as THREE from 'three';
import { texturaEscenario, texturaMarca, texturaPared, texturaPunto, texturaVertical } from './texturas.js';

const COLOR_NIEBLA = '#e6ecf4';

/**
 * Laboratorio futurista claro, inspirado en el fondo de la imagen de Diver:
 * piso blanco con escenario circular, paredes de paneles con tiras de luz,
 * anillo de luz en el techo y partículas flotantes.
 */
export function crearEntorno(escena, laboratorio) {
  escena.background = new THREE.Color(COLOR_NIEBLA);
  escena.fog = new THREE.Fog(COLOR_NIEBLA, 9, 22);

  // ---------- Luces ----------
  escena.add(new THREE.HemisphereLight('#ffffff', '#b9c6d8', 1.35));
  const principal = new THREE.DirectionalLight('#ffffff', 2.1);
  principal.position.set(2.5, 5, 4);
  escena.add(principal);
  const relleno = new THREE.DirectionalLight('#cfe6ff', 0.8);
  relleno.position.set(-4, 3, 1);
  escena.add(relleno);
  const contraluz = new THREE.DirectionalLight('#9fdcff', 0.9);
  contraluz.position.set(0, 3, -5);
  escena.add(contraluz);

  // ---------- Piso ----------
  const piso = new THREE.Mesh(
    new THREE.CircleGeometry(24, 64),
    new THREE.MeshStandardMaterial({ color: '#f1f4f8', roughness: 0.38, metalness: 0.05 }),
  );
  piso.rotation.x = -Math.PI / 2;
  escena.add(piso);

  const escenario = new THREE.Mesh(
    new THREE.CircleGeometry(5.2, 96),
    new THREE.MeshBasicMaterial({ map: texturaEscenario(), transparent: true, depthWrite: false }),
  );
  escenario.rotation.x = -Math.PI / 2;
  escenario.position.y = 0.002;
  escena.add(escenario);

  // Anillos luminosos en el piso
  const matAnillo = new THREE.MeshBasicMaterial({ color: '#7fd6f5', transparent: true, opacity: 0.85, toneMapped: false });
  const anillos = [];
  for (const [r, ancho, arco] of [[1.15, 0.025, Math.PI * 1.4], [5.25, 0.035, Math.PI * 2]]) {
    const anillo = new THREE.Mesh(new THREE.RingGeometry(r - ancho, r, 128, 1, 0, arco), matAnillo);
    anillo.rotation.x = -Math.PI / 2;
    anillo.position.y = 0.004;
    escena.add(anillo);
    anillos.push(anillo);
  }

  // ---------- Paredes ----------
  const texPared = texturaPared();
  texPared.wrapS = THREE.RepeatWrapping;
  texPared.repeat.set(18, 1);
  const pared = new THREE.Mesh(
    new THREE.CylinderGeometry(11, 11, 6.5, 96, 1, true),
    new THREE.MeshStandardMaterial({ map: texPared, side: THREE.BackSide, roughness: 0.6, metalness: 0 }),
  );
  pared.position.y = 3.25;
  escena.add(pared);

  // Marca del laboratorio en la pared del fondo
  const marca = new THREE.Mesh(
    new THREE.PlaneGeometry(9, 1.125),
    new THREE.MeshBasicMaterial({
      map: texturaMarca(laboratorio.toUpperCase()),
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
      fog: false,
    }),
  );
  marca.position.set(0, 5.1, -10.6);
  escena.add(marca);

  // ---------- Techo: anillo de luz ----------
  const anilloTecho = new THREE.Mesh(
    new THREE.TorusGeometry(3.6, 0.06, 12, 128),
    new THREE.MeshBasicMaterial({ color: '#e9fbff', toneMapped: false }),
  );
  anilloTecho.rotation.x = Math.PI / 2;
  anilloTecho.position.y = 5.2;
  escena.add(anilloTecho);

  // Columnas de luz alrededor
  const matColumna = new THREE.MeshBasicMaterial({
    color: '#8fdcff',
    alphaMap: texturaVertical([[0, 'rgba(255,255,255,0)'], [0.5, 'rgba(255,255,255,0.9)'], [1, 'rgba(255,255,255,0)']]),
    transparent: true,
    opacity: 0.7,
    depthWrite: false,
    toneMapped: false,
  });
  const geoColumna = new THREE.BoxGeometry(0.05, 4.2, 0.05);
  for (let i = 0; i < 14; i++) {
    const a = Math.PI * 0.5 + ((i - 6.5) / 14) * Math.PI * 1.9;
    const columna = new THREE.Mesh(geoColumna, matColumna);
    columna.position.set(Math.cos(a) * 10.85, 2.4, -Math.sin(a) * 10.85);
    escena.add(columna);
  }

  // ---------- Partículas ----------
  const N = 260;
  const posiciones = new Float32Array(N * 3);
  const velocidades = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const r = 1 + Math.random() * 8;
    const a = Math.random() * Math.PI * 2;
    posiciones[i * 3] = Math.cos(a) * r;
    posiciones[i * 3 + 1] = Math.random() * 4.5;
    posiciones[i * 3 + 2] = Math.sin(a) * r;
    velocidades[i] = 0.05 + Math.random() * 0.12;
  }
  const geoParticulas = new THREE.BufferGeometry();
  geoParticulas.setAttribute('position', new THREE.BufferAttribute(posiciones, 3));
  const particulas = new THREE.Points(
    geoParticulas,
    new THREE.PointsMaterial({
      color: '#6fd0f5',
      size: 0.045,
      map: texturaPunto(),
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  escena.add(particulas);

  return {
    update(t, dt) {
      anillos[0].rotation.z = t * 0.15;
      const p = geoParticulas.attributes.position.array;
      for (let i = 0; i < N; i++) {
        p[i * 3 + 1] += velocidades[i] * dt;
        p[i * 3] += Math.sin(t * 0.5 + i) * 0.0008;
        if (p[i * 3 + 1] > 4.5) p[i * 3 + 1] = 0;
      }
      geoParticulas.attributes.position.needsUpdate = true;
      matAnillo.opacity = 0.7 + Math.sin(t * 2) * 0.15;
    },
  };
}
