import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { texturaRadial } from './texturas.js';

/**
 * DIVER — el agente de Divergency IA, modelado en 3D a partir de su imagen oficial
 * (src/img/diver.jpeg): robot chibi plateado, acentos azules, ojos grandes cian,
 * audífonos azules, antena luminosa, núcleo en el pecho y botas azules.
 *
 * Origen del grupo = entre los pies (y = 0 es el piso). Altura ≈ 1.07 m con antena.
 */

const COLORES = {
  plata: '#d4d9e0',
  plataCara: '#b9c0ca',
  plataOscura: '#a3abb6',
  azul: '#6b9ae0',
  gris: '#4a515d',
  brillo: '#a6f0ff',
  sonrisa: '#2c3340',
};

const amortiguar = (a, b, vel, dt) => a + (b - a) * (1 - Math.exp(-vel * dt));
function amortiguarAngulo(a, b, vel, dt) {
  let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * (1 - Math.exp(-vel * dt));
}
const Z = new THREE.Vector3(0, 0, 1);

/** Coloca un objeto sobre la superficie de un elipsoide, orientado según la normal. */
function sobreElipsoide(obj, centro, radios, x, y, salida = 0) {
  const nx = x / radios.x;
  const ny = (y - centro.y) / radios.y;
  const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
  const z = centro.z + nz * radios.z;
  const normal = new THREE.Vector3(
    x / radios.x ** 2,
    (y - centro.y) / radios.y ** 2,
    (z - centro.z) / radios.z ** 2,
  ).normalize();
  obj.position.set(centro.x + x, y, z).addScaledVector(normal, salida);
  obj.quaternion.setFromUnitVectors(Z, normal);
  return obj;
}

export class Diver {
  constructor() {
    this.grupo = new THREE.Group();
    this.grupo.name = 'Diver';
    this.cuerpo = new THREE.Group();
    this.grupo.add(this.cuerpo);

    // Estado de animación
    this.objetivo = new THREE.Vector3();
    this.escalaObjetivo = 1;
    this.puntero = new THREE.Vector2();
    this.hablando = false;
    this.escuchando = false;
    this.nivelVoz = null; // función 0–1 con el volumen de la voz
    this.presentando = 0; // -1 izquierda, 1 derecha, 0 nada (lado de la vitrina, visto desde Diver)
    this.tSaludo = 0;
    this.tCelebrar = 0;
    this.fasePaso = 0;
    this.caminar = 0;
    this.proximoParpadeo = 1.5;
    this.parpadeo = 0;
    this._vel = new THREE.Vector3();

    const M = {
      plata: new THREE.MeshStandardMaterial({ color: COLORES.plata, metalness: 0.55, roughness: 0.3 }),
      cara: new THREE.MeshStandardMaterial({ color: COLORES.plataCara, metalness: 0.6, roughness: 0.26 }),
      plataOscura: new THREE.MeshStandardMaterial({ color: COLORES.plataOscura, metalness: 0.75, roughness: 0.3 }),
      azul: new THREE.MeshStandardMaterial({ color: COLORES.azul, metalness: 0.25, roughness: 0.34 }),
      gris: new THREE.MeshStandardMaterial({ color: COLORES.gris, metalness: 0.6, roughness: 0.42 }),
      brillo: new THREE.MeshBasicMaterial({ color: COLORES.brillo, toneMapped: false }),
      sonrisa: new THREE.MeshBasicMaterial({ color: COLORES.sonrisa }),
    };
    this.materiales = M;

    const texOjo = texturaRadial([
      [0, '#ffffff'], [0.38, '#f2fdff'], [0.66, '#a9ecff'], [0.88, '#5cc8f2'], [1, '#3aa7dc'],
    ], 128);
    const texNucleo = texturaRadial([
      [0, '#ffffff'], [0.4, '#d9faff'], [0.75, '#7fdcff'], [1, '#3b9fd6'],
    ], 128);

    // ======================= CABEZA =======================
    this.cuello = new THREE.Group(); // pivote de la cabeza, en el cuello
    this.cuello.position.y = 0.535;
    this.cuerpo.add(this.cuello);
    const cabeza = new THREE.Group();
    cabeza.position.y = 0.2;
    this.cuello.add(cabeza);
    this.cabeza = cabeza;

    // Casco (con líneas luminosas que siguen su curvatura)
    const casco = new THREE.Group();
    casco.scale.set(1.08, 1, 0.98);
    cabeza.add(casco);
    casco.add(new THREE.Mesh(new THREE.SphereGeometry(0.2, 64, 48), M.plata));
    for (const lado of [-1, 1]) {
      const x = 0.125;
      const r = Math.sqrt(0.2 ** 2 - x ** 2);
      const geo = new THREE.TorusGeometry(r, 0.0035, 6, 64, Math.PI + 0.25);
      geo.rotateZ(0.35);
      const linea = new THREE.Mesh(geo, M.brillo);
      linea.rotation.y = Math.PI / 2;
      linea.position.x = lado * x;
      casco.add(linea);
    }

    // Placa facial (ligeramente más oscura, sobresale del casco)
    const caraC = new THREE.Vector3(0, -0.032, 0.036);
    const caraR = new THREE.Vector3(0.182, 0.162, 0.18);
    const cara = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 48), M.cara);
    cara.scale.copy(caraR);
    cara.position.copy(caraC);
    cabeza.add(cara);

    // Ojos grandes y luminosos con bisel
    this.ojos = [];
    for (const lado of [-1, 1]) {
      const ojo = new THREE.Group();
      sobreElipsoide(ojo, caraC, caraR, lado * 0.098, -0.052, 0.002);
      const bisel = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.0095, 12, 48), M.plataOscura);
      ojo.add(bisel);
      const parpado = new THREE.Group(); // lo que se escala al parpadear
      const lente = new THREE.Mesh(
        new THREE.CircleGeometry(0.05, 48),
        new THREE.MeshBasicMaterial({ map: texOjo, toneMapped: false }),
      );
      lente.position.z = 0.001;
      parpado.add(lente);
      const domo = new THREE.Mesh(
        new THREE.SphereGeometry(0.05, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2),
        new THREE.MeshPhysicalMaterial({
          color: '#ffffff', transparent: true, opacity: 0.18, roughness: 0.05, metalness: 0,
          clearcoat: 1, clearcoatRoughness: 0.05, depthWrite: false,
        }),
      );
      domo.rotation.x = Math.PI / 2;
      domo.scale.set(1, 0.35, 1);
      parpado.add(domo);
      ojo.add(parpado);
      cabeza.add(ojo);
      this.ojos.push(parpado);
    }

    // Sonrisa (arco) + boca abierta al hablar
    const boca = new THREE.Group();
    sobreElipsoide(boca, caraC, caraR, 0.01, -0.152, 0.002);
    const geoSonrisa = new THREE.TorusGeometry(0.05, 0.0042, 8, 32, 1.3);
    geoSonrisa.rotateZ(-Math.PI / 2 - 0.65);
    geoSonrisa.translate(0, 0.05, 0);
    this.sonrisa = new THREE.Mesh(geoSonrisa, M.sonrisa);
    boca.add(this.sonrisa);
    this.bocaAbierta = new THREE.Mesh(new THREE.CircleGeometry(0.024, 32), M.sonrisa);
    this.bocaAbierta.position.set(0, 0.014, 0.001);
    this.bocaAbierta.scale.set(1, 0.01, 1);
    boca.add(this.bocaAbierta);
    cabeza.add(boca);

    // Triángulo luminoso en la frente
    const triangulo = new THREE.Mesh(new THREE.CircleGeometry(0.022, 3), M.brillo);
    triangulo.geometry.rotateZ(-Math.PI / 2);
    triangulo.geometry.scale(1.15, 0.85, 1);
    sobreElipsoide(triangulo, new THREE.Vector3(), new THREE.Vector3(0.216, 0.2, 0.196), 0, 0.118, 0.002);
    cabeza.add(triangulo);

    // Cresta azul con ranura de luz
    const cresta = new THREE.Mesh(new RoundedBoxGeometry(0.11, 0.045, 0.12, 4, 0.016), M.azul);
    cresta.position.set(0, 0.19, 0.045);
    cresta.rotation.x = 0.24;
    const ranura = new THREE.Mesh(new RoundedBoxGeometry(0.068, 0.014, 0.012, 2, 0.005), M.brillo);
    ranura.position.set(0, 0.002, 0.058);
    cresta.add(ranura);
    cabeza.add(cresta);

    // Antena
    const baseAntena = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.024, 0.026, 20), M.plataOscura);
    baseAntena.position.set(0, 0.222, 0.02);
    cabeza.add(baseAntena);
    const tallo = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0065, 0.085, 10), M.plataOscura);
    tallo.position.set(0, 0.275, 0.02);
    cabeza.add(tallo);
    this.puntaAntena = new THREE.Mesh(new THREE.SphereGeometry(0.02, 20, 14), M.brillo.clone());
    this.puntaAntena.position.set(0, 0.325, 0.02);
    cabeza.add(this.puntaAntena);

    // Audífonos
    for (const lado of [-1, 1]) {
      const audifono = new THREE.Group();
      audifono.position.set(lado * 0.218, -0.04, -0.005);
      const copa = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.07, 0.052, 40), M.azul);
      copa.rotation.z = Math.PI / 2;
      audifono.add(copa);
      const disco = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.014, 40), M.cara);
      disco.rotation.z = Math.PI / 2;
      disco.position.x = lado * 0.03;
      audifono.add(disco);
      const aro = new THREE.Mesh(new THREE.TorusGeometry(0.042, 0.0055, 8, 40), M.brillo);
      aro.rotation.y = Math.PI / 2;
      aro.position.x = lado * 0.038;
      audifono.add(aro);
      const centro = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.008, 24), M.plataOscura);
      centro.rotation.z = Math.PI / 2;
      centro.position.x = lado * 0.039;
      audifono.add(centro);
      cabeza.add(audifono);
    }

    // ======================= CUELLO Y TORSO =======================
    this.torso = new THREE.Group();
    this.cuerpo.add(this.torso);

    const cuelloMalla = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.05, 0.034, 24), M.gris);
    cuelloMalla.position.y = 0.52;
    this.torso.add(cuelloMalla);
    for (const y of [0.511, 0.529]) {
      const anillo = new THREE.Mesh(new THREE.TorusGeometry(0.048, 0.006, 8, 32), M.gris);
      anillo.rotation.x = Math.PI / 2;
      anillo.position.y = y;
      this.torso.add(anillo);
    }

    const perfilPecho = [
      [0, 0.37], [0.098, 0.372], [0.113, 0.39], [0.125, 0.425], [0.129, 0.455],
      [0.123, 0.486], [0.105, 0.508], [0.07, 0.522], [0, 0.526],
    ].map(([r, y]) => new THREE.Vector2(r, y));
    const pecho = new THREE.Mesh(new THREE.LatheGeometry(perfilPecho, 48), M.plata);
    pecho.scale.z = 0.82;
    this.torso.add(pecho);

    // Núcleo luminoso del pecho
    const nucleo = new THREE.Group();
    nucleo.position.set(0.012, 0.448, 0.104);
    nucleo.add(new THREE.Mesh(new THREE.TorusGeometry(0.031, 0.0075, 12, 40), M.plataOscura));
    this.nucleo = new THREE.Mesh(
      new THREE.CircleGeometry(0.027, 40),
      new THREE.MeshBasicMaterial({ map: texNucleo, toneMapped: false }),
    );
    this.nucleo.position.z = 0.002;
    nucleo.add(this.nucleo);
    this.torso.add(nucleo);

    // Detalles: pequeñas luces en el pecho
    for (const lado of [-1, 1]) {
      const luz = new THREE.Mesh(new RoundedBoxGeometry(0.026, 0.008, 0.01, 2, 0.003), M.brillo);
      luz.position.set(lado * 0.085, 0.4, 0.078);
      luz.rotation.y = lado * 0.6;
      this.torso.add(luz);
    }

    // Cinturón azul con línea de luz
    const cinturon = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.099, 0.042, 48), M.azul);
    cinturon.position.y = 0.357;
    cinturon.scale.z = 0.82;
    this.torso.add(cinturon);
    const lineaCinturon = new THREE.Mesh(new THREE.TorusGeometry(0.1045, 0.0035, 6, 64), M.brillo);
    lineaCinturon.rotation.x = Math.PI / 2;
    lineaCinturon.scale.set(1, 0.82, 1);
    lineaCinturon.position.y = 0.36;
    this.torso.add(lineaCinturon);

    const abdomen = new THREE.Mesh(new THREE.CylinderGeometry(0.086, 0.09, 0.04, 40), M.gris);
    abdomen.position.y = 0.321;
    abdomen.scale.z = 0.82;
    this.torso.add(abdomen);

    const cadera = new THREE.Mesh(
      new THREE.SphereGeometry(0.1, 40, 20, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2),
      M.plata,
    );
    cadera.scale.set(1.06, 0.78, 0.86);
    cadera.position.y = 0.305;
    this.torso.add(cadera);
    const borde = new THREE.Mesh(new THREE.CylinderGeometry(0.106, 0.106, 0.012, 40), M.plata);
    borde.scale.z = 0.86;
    borde.position.y = 0.306;
    this.torso.add(borde);

    // ======================= BRAZOS =======================
    this.brazos = {};
    for (const lado of [-1, 1]) {
      // Hombrera
      const hombro = new THREE.Group();
      hombro.position.set(lado * 0.142, 0.47, 0);
      const hombrera = new THREE.Mesh(new THREE.SphereGeometry(0.052, 32, 20), M.plata);
      hombrera.scale.set(1.05, 0.95, 1);
      hombro.add(hombrera);
      const franja = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.011, 10, 32), M.azul);
      franja.rotation.y = Math.PI / 2;
      franja.position.x = lado * 0.024;
      hombro.add(franja);
      this.torso.add(hombro);

      const brazo = new THREE.Group();
      brazo.position.set(lado * 0.152, 0.458, 0);
      const articulacion = new THREE.Mesh(new THREE.SphereGeometry(0.033, 20, 14), M.gris);
      brazo.add(articulacion);
      const superior = new THREE.Mesh(new THREE.CapsuleGeometry(0.03, 0.06, 6, 16), M.plata);
      superior.position.y = -0.06;
      brazo.add(superior);
      const codo = new THREE.Mesh(new THREE.SphereGeometry(0.031, 20, 14), M.gris);
      codo.position.y = -0.112;
      brazo.add(codo);
      const luzCodo = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.004, 8, 28), M.brillo);
      luzCodo.rotation.y = Math.PI / 2;
      luzCodo.position.set(lado * 0.027, -0.112, 0.004);
      brazo.add(luzCodo);

      const antebrazo = new THREE.Group();
      antebrazo.position.y = -0.112;
      brazo.add(antebrazo);
      const ante = new THREE.Mesh(new THREE.CapsuleGeometry(0.033, 0.044, 6, 16), M.plata);
      ante.position.y = -0.045;
      antebrazo.add(ante);
      const puno = new THREE.Mesh(new THREE.CylinderGeometry(0.041, 0.037, 0.034, 28), M.azul);
      puno.position.y = -0.083;
      antebrazo.add(puno);

      const mano = new THREE.Group();
      mano.position.y = -0.104;
      antebrazo.add(mano);
      const palma = new THREE.Mesh(new RoundedBoxGeometry(0.058, 0.05, 0.028, 3, 0.011), M.plataOscura);
      palma.position.y = -0.024;
      mano.add(palma);
      const geoDedo = new THREE.CapsuleGeometry(0.0085, 0.03, 4, 10);
      const dedos = [];
      [-0.021, -0.007, 0.007, 0.021].forEach((x, i) => {
        const dedo = new THREE.Mesh(geoDedo, M.plataOscura);
        dedo.position.set(x, -0.066 + Math.abs(i - 1.5) * 0.004, 0);
        dedo.rotation.z = -x * 2.2;
        mano.add(dedo);
        dedos.push(dedo);
      });
      const pulgar = new THREE.Mesh(geoDedo, M.plataOscura);
      pulgar.position.set(-lado * 0.034, -0.03, 0.006);
      pulgar.rotation.z = lado * 0.75;
      mano.add(pulgar);

      this.torso.add(brazo);
      this.brazos[lado] = { brazo, antebrazo, mano, dedos };
    }

    // ======================= PIERNAS =======================
    this.piernas = {};
    for (const lado of [-1, 1]) {
      const pierna = new THREE.Group();
      pierna.position.set(lado * 0.062, 0.262, 0);
      const muslo = new THREE.Mesh(new THREE.CapsuleGeometry(0.042, 0.03, 6, 16), M.plata);
      muslo.position.y = -0.04;
      pierna.add(muslo);
      const rodilla = new THREE.Mesh(new THREE.SphereGeometry(0.047, 28, 18), M.azul);
      rodilla.scale.set(1, 0.9, 0.95);
      rodilla.position.y = -0.098;
      pierna.add(rodilla);
      const luzRodilla = new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.0042, 8, 24), M.brillo);
      luzRodilla.position.set(lado * 0.03, -0.098, 0.034);
      luzRodilla.rotation.y = lado * 0.75;
      pierna.add(luzRodilla);
      const espinilla = new THREE.Mesh(new THREE.CylinderGeometry(0.043, 0.05, 0.075, 28), M.plata);
      espinilla.position.y = -0.15;
      pierna.add(espinilla);

      const bota = new THREE.Group();
      bota.position.y = -0.2;
      const tobillo = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.052, 0.024, 28), M.plata);
      tobillo.position.y = 0.002;
      bota.add(tobillo);
      const calzado = new THREE.Mesh(new THREE.SphereGeometry(0.06, 32, 20), M.azul);
      calzado.scale.set(1.02, 0.62, 1.45);
      calzado.position.set(0, -0.024, 0.022);
      bota.add(calzado);
      const suela = new THREE.Mesh(new THREE.CylinderGeometry(0.061, 0.061, 0.014, 32), M.gris);
      suela.scale.set(1.02, 1, 1.45);
      suela.position.set(0, -0.053, 0.022);
      bota.add(suela);
      pierna.add(bota);

      this.cuerpo.add(pierna);
      this.piernas[lado] = pierna;
    }

    // Zona invisible para detectar toques
    this.zonaToque = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.28, 0.5, 4, 12),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    this.zonaToque.position.y = 0.55;
    this.grupo.add(this.zonaToque);

    // Sombra de contacto (se añade a la escena por separado)
    this.sombra = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({
        map: texturaRadial([[0, 'rgba(30,45,70,0.55)'], [0.45, 'rgba(30,45,70,0.28)'], [1, 'rgba(30,45,70,0)']]),
        transparent: true,
        depthWrite: false,
      }),
    );
    this.sombra.rotation.x = -Math.PI / 2;
    this.sombra.position.y = 0.004;
    this.sombra.renderOrder = 1;
  }

  colocar(posicion, escala = 1) {
    this.objetivo.copy(posicion);
    this.grupo.position.copy(posicion);
    this.escalaObjetivo = escala;
    this.grupo.scale.setScalar(escala);
  }

  irA(posicion, escala = this.escalaObjetivo) {
    this.objetivo.copy(posicion);
    this.escalaObjetivo = escala;
  }

  saludar() { this.tSaludo = 2.6; }
  celebrar() { this.tCelebrar = 1.5; }

  update(t, dt, camara) {
    const g = this.grupo;
    const dtMov = Math.min(dt, 0.5); // el desplazamiento usa tiempo real: llega a tiempo aunque el equipo sea lento
    dt = Math.min(dt, 0.05);

    // ---- Caminar hacia el objetivo (velocidad limitada) ----
    const dx = this.objetivo.x - g.position.x;
    const dz = this.objetivo.z - g.position.z;
    const dist = Math.hypot(dx, dz);
    const velMax = 1.8;
    const paso = Math.min(dist, Math.max(dist * 3, 0.25) * dtMov, velMax * dtMov);
    if (dist > 1e-4) {
      g.position.x += (dx / dist) * paso;
      g.position.z += (dz / dist) * paso;
    }
    g.position.y = amortiguar(g.position.y, this.objetivo.y, 4, dt);
    const velocidad = paso / dtMov;
    this.caminar = amortiguar(this.caminar, velocidad > 0.15 ? 1 : 0, 8, dt);
    this.fasePaso += velocidad * dt * 13;
    g.scale.setScalar(amortiguar(g.scale.x, this.escalaObjetivo, 3, dt));

    // ---- Orientación: hacia donde camina, o hacia la cámara (girado hacia la vitrina al presentar) ----
    const yawCamara = Math.atan2(camara.position.x - g.position.x, camara.position.z - g.position.z);
    let yaw = yawCamara;
    if (this.caminar > 0.5 && dist > 0.05) yaw = Math.atan2(dx, dz);
    else if (this.presentando) yaw = yawCamara + this.presentando * 0.5;
    g.rotation.y = amortiguarAngulo(g.rotation.y, yaw, 5, dt);

    // ---- Cuerpo: rebote al caminar, respiración, balanceo ----
    const w = this.caminar;
    const s = Math.sin(this.fasePaso);
    this.cuerpo.position.y = Math.abs(Math.cos(this.fasePaso)) * 0.018 * w;
    this.cuerpo.rotation.z = Math.sin(t * 0.9) * 0.015 * (1 - w) + s * 0.04 * w;
    this.torso.scale.y = 1 + Math.sin(t * 2.2) * 0.006;
    this.piernas[-1].rotation.x = s * 0.55 * w;
    this.piernas[1].rotation.x = -s * 0.55 * w;

    // ---- Cabeza: mira al visitante y sigue el puntero ----
    const giroCabeza = (this.presentando && w < 0.5 ? -this.presentando * 0.42 : 0) + this.puntero.x * 0.35;
    this.cuello.rotation.y = amortiguar(this.cuello.rotation.y, giroCabeza, 5, dt);
    const asentir = this.hablando ? Math.sin(t * 5.5) * 0.035 : 0;
    this.cuello.rotation.x = amortiguar(this.cuello.rotation.x, -this.puntero.y * 0.18 + asentir + 0.04, 5, dt);
    // Al escuchar, inclina la cabeza como prestando atención
    this.cuello.rotation.z = amortiguar(this.cuello.rotation.z, this.escuchando ? 0.2 : Math.sin(t * 0.7) * 0.05, this.escuchando ? 5 : 3, dt);

    // ---- Ojos: parpadeo y ojos felices ----
    this.proximoParpadeo -= dt;
    if (this.proximoParpadeo <= 0) {
      this.parpadeo = 0.15;
      this.proximoParpadeo = 2 + Math.random() * 3.5;
    }
    let escalaOjo = 1;
    if (this.parpadeo > 0) {
      this.parpadeo -= dt;
      escalaOjo = 0.08 + Math.abs(this.parpadeo / 0.15 - 0.5) * 1.84;
    }
    if (this.tCelebrar > 0) escalaOjo = 0.4;
    for (const ojo of this.ojos) ojo.scale.y = amortiguar(ojo.scale.y, escalaOjo, 35, dt);

    // ---- Boca ----
    // La boca sigue el volumen real de la voz (o una oscilación si no hay medición)
    const nivel = this.hablando ? (this.nivelVoz ? this.nivelVoz() : 0.25 + Math.abs(Math.sin(t * 13) * 0.45 + Math.sin(t * 21) * 0.3)) : 0;
    const apertura = this.hablando ? 0.06 + Math.min(1, nivel) * 0.95 : 0.01;
    this.bocaAbierta.scale.y = amortiguar(this.bocaAbierta.scale.y, apertura, 25, dt);

    // ---- Luces ----
    const pulso = 0.5 + Math.sin(t * 3) * 0.5;
    const pulsoEscucha = this.escuchando ? 0.5 + Math.sin(t * 9) * 0.5 : 0;
    this.puntaAntena.material.color.setHSL(this.escuchando ? 0.98 : 0.53, 1, this.hablando ? 0.82 : this.escuchando ? 0.55 + pulsoEscucha * 0.2 : 0.66 + pulso * 0.12);
    this.nucleo.scale.setScalar(0.94 + pulso * 0.08);

    // ---- Brazos ----
    this.tSaludo = Math.max(0, this.tSaludo - dt);
    for (const lado of [-1, 1]) {
      const { brazo, antebrazo } = this.brazos[lado];
      // Pose de reposo + balanceo al caminar
      let bz = lado * 0.2, bx = -0.12 + (lado === 1 ? s : -s) * 0.45 * w, az = lado * 0.18, ax = -0.15;

      if (this.hablando && w < 0.5) {
        // Gestos suaves mientras habla (con el brazo que no presenta)
        bx += Math.sin(t * 2.6 + lado) * 0.12 - 0.12;
        az += lado * (0.25 + Math.sin(t * 3.1 + lado * 2) * 0.15);
        ax -= 0.25;
      }
      if (this.presentando === lado && w < 0.5) {
        // Presentar: brazo extendido señalando la vitrina
        bz = lado * 1.05;
        bx = -0.55;
        az = lado * 0.3;
        ax = -0.1;
      }
      if (lado === 1 && this.tSaludo > 0) {
        // Saludo como en la foto: brazo afuera, antebrazo arriba, mano abierta
        const k = Math.min(1, this.tSaludo / 0.35, (2.6 - this.tSaludo) / 0.3);
        bz = THREE.MathUtils.lerp(bz, 1.25, k);
        bx = THREE.MathUtils.lerp(bx, -0.2, k);
        az = THREE.MathUtils.lerp(az, 1.6 + Math.sin(t * 10) * 0.32, k);
        ax = THREE.MathUtils.lerp(ax, 0, k);
      }
      if (this.tCelebrar > 0) {
        bz = lado * 2.5;
        az = lado * 0.4;
        bx = 0;
      }
      brazo.rotation.z = amortiguar(brazo.rotation.z, bz, 10, dt);
      brazo.rotation.x = amortiguar(brazo.rotation.x, bx, 10, dt);
      antebrazo.rotation.z = amortiguar(antebrazo.rotation.z, az, 12, dt);
      antebrazo.rotation.x = amortiguar(antebrazo.rotation.x, ax, 12, dt);
    }

    // ---- Celebración: salto con giro ----
    if (this.tCelebrar > 0) {
      this.tCelebrar = Math.max(0, this.tCelebrar - dt);
      const p = 1 - this.tCelebrar / 1.5;
      this.cuerpo.rotation.y = p * Math.PI * 2;
      this.cuerpo.position.y += Math.sin(p * Math.PI) * 0.2;
    } else {
      this.cuerpo.rotation.y = 0;
    }

    // ---- Sombra ----
    this.sombra.position.set(g.position.x, 0.004, g.position.z);
    const altura = this.cuerpo.position.y;
    this.sombra.scale.setScalar(g.scale.x * (0.62 - altura * 0.6));
    this.sombra.material.opacity = 1 - altura * 2.5;
  }
}
