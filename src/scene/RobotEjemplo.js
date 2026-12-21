import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

/**
 * Robots de ejemplo (marcadores de posición) mientras llegan las imágenes
 * o modelos reales. Variante 0: rover con cámara. Variante 1: brazo robótico.
 * Cada uno cabe en ~0.55 × 0.75 × 0.55 m y se apoya en y = 0.
 */
export function crearRobotEjemplo(variante, colorAcento) {
  const acento = new THREE.Color(colorAcento);
  const blanco = new THREE.MeshStandardMaterial({ color: '#eef1f6', roughness: 0.32, metalness: 0.2 });
  const metal = new THREE.MeshStandardMaterial({ color: '#8d96a3', roughness: 0.3, metalness: 0.85 });
  const oscuro = new THREE.MeshStandardMaterial({ color: '#2b313c', roughness: 0.6, metalness: 0.3 });
  const color = new THREE.MeshStandardMaterial({ color: acento, roughness: 0.35, metalness: 0.3 });
  const luz = new THREE.MeshBasicMaterial({ color: acento.clone().lerp(new THREE.Color('#ffffff'), 0.45), toneMapped: false });

  return variante % 2 === 0 ? rover() : brazo();

  function rover() {
    const g = new THREE.Group();
    const chasis = new THREE.Mesh(new RoundedBoxGeometry(0.42, 0.13, 0.3, 4, 0.04), blanco);
    chasis.position.y = 0.15;
    g.add(chasis);
    const cubierta = new THREE.Mesh(new RoundedBoxGeometry(0.3, 0.05, 0.22, 3, 0.02), color);
    cubierta.position.y = 0.235;
    g.add(cubierta);
    const ruedas = [];
    for (const x of [-0.14, 0.14]) {
      for (const z of [-0.17, 0.17]) {
        const rueda = new THREE.Group();
        rueda.position.set(x, 0.07, z);
        const llanta = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.05, 28), oscuro);
        llanta.rotation.x = Math.PI / 2;
        rueda.add(llanta);
        const rin = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.052, 16), metal);
        rin.rotation.x = Math.PI / 2;
        rueda.add(rin);
        g.add(rueda);
        ruedas.push(rueda);
      }
    }
    const mastil = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.018, 0.22, 12), metal);
    mastil.position.set(0.08, 0.36, 0);
    g.add(mastil);
    const cabeza = new THREE.Group();
    cabeza.position.set(0.08, 0.49, 0);
    const caja = new THREE.Mesh(new RoundedBoxGeometry(0.17, 0.085, 0.1, 3, 0.025), blanco);
    cabeza.add(caja);
    for (const x of [-0.04, 0.04]) {
      const lente = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.02, 20), oscuro);
      lente.rotation.x = Math.PI / 2;
      lente.position.set(x, 0, 0.055);
      cabeza.add(lente);
      const brillo = new THREE.Mesh(new THREE.CircleGeometry(0.012, 16), luz);
      brillo.position.set(x, 0, 0.066);
      cabeza.add(brillo);
    }
    g.add(cabeza);
    const antena = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.16, 6), metal);
    antena.position.set(-0.14, 0.32, -0.08);
    g.add(antena);
    const punta = new THREE.Mesh(new THREE.SphereGeometry(0.014, 12, 8), luz);
    punta.position.set(-0.14, 0.405, -0.08);
    g.add(punta);
    g.scale.setScalar(1.15);

    return {
      grupo: g,
      update(t) {
        cabeza.rotation.y = Math.sin(t * 0.8) * 0.7;
        cabeza.rotation.x = Math.sin(t * 0.5) * 0.12;
        for (const r of ruedas) r.rotation.z = -t * 1.5;
        punta.scale.setScalar(0.8 + Math.abs(Math.sin(t * 3)) * 0.5);
      },
    };
  }

  function brazo() {
    const g = new THREE.Group();
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.17, 0.06, 40), oscuro);
    base.position.y = 0.03;
    g.add(base);
    const anillo = new THREE.Mesh(new THREE.TorusGeometry(0.152, 0.006, 8, 48), luz);
    anillo.rotation.x = Math.PI / 2;
    anillo.position.y = 0.06;
    g.add(anillo);

    const torreta = new THREE.Group();
    torreta.position.y = 0.06;
    g.add(torreta);
    const cuerpo = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 0.09, 32), blanco);
    cuerpo.position.y = 0.045;
    torreta.add(cuerpo);

    const hombro = new THREE.Group();
    hombro.position.y = 0.11;
    torreta.add(hombro);
    const articulacion1 = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.12, 24), color);
    articulacion1.rotation.z = Math.PI / 2;
    hombro.add(articulacion1);
    const segmento1 = new THREE.Mesh(new RoundedBoxGeometry(0.07, 0.26, 0.07, 3, 0.025), blanco);
    segmento1.position.y = 0.13;
    hombro.add(segmento1);

    const codo = new THREE.Group();
    codo.position.y = 0.26;
    hombro.add(codo);
    const articulacion2 = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.1, 24), color);
    articulacion2.rotation.z = Math.PI / 2;
    codo.add(articulacion2);
    const segmento2 = new THREE.Mesh(new RoundedBoxGeometry(0.055, 0.2, 0.055, 3, 0.02), blanco);
    segmento2.position.y = 0.1;
    codo.add(segmento2);

    const muneca = new THREE.Group();
    muneca.position.y = 0.2;
    codo.add(muneca);
    const cabezal = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.04, 20), metal);
    muneca.add(cabezal);
    const led = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.004, 6, 24), luz);
    led.rotation.x = Math.PI / 2;
    muneca.add(led);
    const dedos = [];
    for (const lado of [-1, 1]) {
      const dedo = new THREE.Mesh(new RoundedBoxGeometry(0.014, 0.06, 0.03, 2, 0.006), metal);
      dedo.position.set(lado * 0.02, 0.045, 0);
      dedo.userData.lado = lado;
      muneca.add(dedo);
      dedos.push(dedo);
    }

    return {
      grupo: g,
      update(t) {
        torreta.rotation.y = Math.sin(t * 0.6) * 0.9;
        hombro.rotation.x = -0.35 + Math.sin(t * 0.9) * 0.25;
        codo.rotation.x = 0.9 + Math.sin(t * 0.9 + 1) * 0.35;
        muneca.rotation.x = 0.4 + Math.sin(t * 1.3) * 0.2;
        const abrir = 0.015 + (Math.sin(t * 1.8) * 0.5 + 0.5) * 0.012;
        for (const d of dedos) d.position.x = d.userData.lado * abrir;
      },
    };
  }
}
