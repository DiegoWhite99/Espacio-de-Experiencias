import * as THREE from 'three';
import { Diver } from './Diver.js';
import { crearRobotEjemplo } from './RobotEjemplo.js';
import { FIGURAS } from './RobotsLab.js';
import { iluminar, distanciaParaEncuadrar } from './Visor3D.js';
import { texturaRadial } from './texturas.js';

function sombraContacto(tam = 1, opacidad = 0.5) {
  const sombra = new THREE.Mesh(
    new THREE.PlaneGeometry(tam, tam),
    new THREE.MeshBasicMaterial({
      map: texturaRadial([[0, `rgba(30,45,70,${opacidad})`], [0.45, `rgba(30,45,70,${opacidad * 0.55})`], [1, 'rgba(30,45,70,0)']]),
      transparent: true,
      depthWrite: false,
    }),
  );
  sombra.rotation.x = -Math.PI / 2;
  sombra.position.y = 0.002;
  return sombra;
}

/** Diver en 3D dentro de un elemento HTML. */
export function crearVistaDiver(visor, elemento) {
  const escena = new THREE.Scene();
  iluminar(escena);
  const diver = new Diver();
  diver.colocar(new THREE.Vector3(0, 0, 0), 1);
  escena.add(diver.grupo, diver.sombra);
  const camara = new THREE.PerspectiveCamera(26, 1, 0.05, 30);
  const objetivo = new THREE.Vector3(0, 0.555, 0);

  visor.agregar({
    elemento,
    escena,
    camara,
    orden: 1,
    actualizar(t, dt) {
      // Diver mide ≈1.07 m con antena; con el brazo extendido ocupa ≈0.8 m de ancho
      const d = distanciaParaEncuadrar(camara, 0.44, 0.6, 0.94);
      camara.position.set(0, objetivo.y + d * 0.1, d);
      camara.lookAt(objetivo);
      diver.update(t, dt, camara);
    },
  });
  return diver;
}

/**
 * Un robot en 3D (modelo GLB, imagen o robot de ejemplo) que gira solo
 * y se puede girar arrastrando con el dedo o el mouse.
 * @param {{ desplazarX?: () => number }} opciones  fracción del ancho para correr el robot a la derecha
 */
export function crearVistaRobot(visor, elemento, proyecto, indice, opciones = {}) {
  const escena = new THREE.Scene();
  iluminar(escena);
  const color = new THREE.Color(proyecto.color);
  const pivote = new THREE.Group();
  escena.add(pivote);
  escena.add(sombraContacto(1.3, 0.45));

  // Plataforma giratoria
  const plataforma = new THREE.Group();
  const disco = new THREE.Mesh(
    new THREE.CylinderGeometry(0.34, 0.36, 0.04, 64),
    new THREE.MeshStandardMaterial({ color: '#eef2f7', roughness: 0.35, metalness: 0.3 }),
  );
  disco.position.y = 0.02;
  plataforma.add(disco);
  const aro = new THREE.Mesh(
    new THREE.TorusGeometry(0.352, 0.007, 8, 96),
    new THREE.MeshBasicMaterial({ color: color.clone().lerp(new THREE.Color('#ffffff'), 0.3), toneMapped: false }),
  );
  aro.rotation.x = Math.PI / 2;
  aro.position.y = 0.041;
  plataforma.add(aro);
  escena.add(plataforma);

  const contenido = new THREE.Group();
  contenido.position.y = 0.04;
  pivote.add(contenido);

  const camara = new THREE.PerspectiveCamera(28, 1, 0.05, 30);
  const objetivo = new THREE.Vector3(0, 0.4, 0);
  const medidas = { medioAncho: 0.4, medioAlto: 0.45 };
  let animar = null;
  let mezclador = null;
  let soloVaiven = false;

  // ---------- Arrastrar para girar ----------
  let giro = 0;
  let velocidad = 0;
  let arrastrando = false;
  let ultimoX = 0;
  let ultimoToque = -10;
  let tiempoActual = 0; // mismo reloj que la animación
  elemento.addEventListener('pointerdown', (e) => {
    arrastrando = true;
    ultimoX = e.clientX;
    velocidad = 0;
    elemento.setPointerCapture(e.pointerId);
    e.stopPropagation();
  });
  elemento.addEventListener('pointermove', (e) => {
    if (!arrastrando) return;
    const dx = e.clientX - ultimoX;
    ultimoX = e.clientX;
    velocidad = dx * 0.012;
    giro += velocidad;
    ultimoToque = tiempoActual;
    e.stopPropagation();
  });
  const soltar = (e) => {
    arrastrando = false;
    e.stopPropagation();
  };
  elemento.addEventListener('pointerup', soltar);
  elemento.addEventListener('pointercancel', soltar);

  let cajaFija = null; // medidas que da el modelo (si cambia de forma, p. ej. el gorro de Bang)
  function medir() {
    if (cajaFija) {
      medidas.medioAncho = Math.max(0.42, cajaFija.medioAncho) * 1.05;
      medidas.medioAlto = ((cajaFija.alto + 0.09) / 2) * 1.06;
      objetivo.y = medidas.medioAlto * 0.94;
      return;
    }
    const caja = new THREE.Box3().setFromObject(contenido);
    const tam = caja.getSize(new THREE.Vector3());
    // al girar, el ancho visible máximo es la diagonal en planta
    medidas.medioAncho = Math.max(0.42, Math.hypot(tam.x, tam.z) / 2) * 1.05; // la plataforma mide 0.36 de radio
    medidas.medioAlto = Math.max(0.3, (caja.max.y + 0.05) / 2) * 1.12; // margen: la cámara mira un poco desde arriba
    objetivo.y = medidas.medioAlto * 0.94;
  }

  async function cargar() {
    try {
      if (proyecto.modelo) await cargarModelo(proyecto.modelo);
      else if (FIGURAS[proyecto.figura]) usarFigura(FIGURAS[proyecto.figura]);
      else if (proyecto.imagen) await cargarImagen(proyecto.imagen);
      else usarEjemplo();
    } catch (err) {
      console.warn(`[Robot] No se pudo cargar "${proyecto.nombre}". Se usa un robot de ejemplo.`, err);
      contenido.clear();
      usarEjemplo();
    }
    medir();
  }

  /** Robot del laboratorio modelado en 3D (RobotsLab.js). */
  function usarFigura(crear) {
    const robot = crear();
    contenido.add(robot.grupo);
    if (robot.piso) escena.add(robot.piso);
    animar = robot.update;
    cajaFija = robot.caja || null;
  }

  function usarEjemplo() {
    const robot = crearRobotEjemplo(indice, color);
    contenido.add(robot.grupo);
    animar = robot.update;
  }

  async function cargarModelo(url) {
    const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
    const gltf = await new GLTFLoader().loadAsync(url);
    const modelo = gltf.scene;
    const caja = new THREE.Box3().setFromObject(modelo);
    const tam = caja.getSize(new THREE.Vector3());
    const escala = (0.85 / Math.max(tam.x, tam.y, tam.z)) * (proyecto.escalaModelo ?? 1);
    modelo.scale.setScalar(escala);
    caja.setFromObject(modelo);
    const centro = caja.getCenter(new THREE.Vector3());
    modelo.position.set(-centro.x, -caja.min.y, -centro.z);
    contenido.add(modelo);
    if (gltf.animations?.length) {
      mezclador = new THREE.AnimationMixer(modelo);
      for (const clip of gltf.animations) mezclador.clipAction(clip).play();
    }
  }

  async function cargarImagen(url) {
    const textura = await new THREE.TextureLoader().loadAsync(url);
    textura.colorSpace = THREE.SRGBColorSpace;
    textura.anisotropy = 8;
    const { width, height } = textura.image;
    const alto = 0.8;
    const ancho = (alto * width) / height;
    const plano = new THREE.Mesh(
      new THREE.PlaneGeometry(ancho, alto),
      new THREE.MeshBasicMaterial({ map: textura, transparent: true, alphaTest: 0.04, side: THREE.DoubleSide, toneMapped: false }),
    );
    plano.position.y = alto / 2;
    contenido.add(plano);
    soloVaiven = true; // una foto no se gira completa
  }

  const listo = cargar();

  visor.agregar({
    elemento,
    escena,
    camara,
    actualizar(t, dt, ancho, alto) {
      tiempoActual = t;
      const quieto = !arrastrando && t - ultimoToque > 2.5;
      if (!arrastrando) {
        velocidad *= Math.exp(-dt * 3);
        giro += velocidad;
        if (quieto) giro += dt * (soloVaiven ? 0 : 0.4);
      }
      pivote.rotation.y = soloVaiven ? Math.sin(t * 0.6) * 0.35 + THREE.MathUtils.clamp(giro, -0.6, 0.6) : giro;
      plataforma.rotation.y = pivote.rotation.y;
      contenido.position.y = 0.045 + Math.sin(t * 1.4 + indice) * 0.008;
      animar?.(t);
      mezclador?.update(dt);

      // Si el robot se corre a la derecha, necesita más margen a los lados
      const desplazar = opciones.desplazarX?.() ?? 0;
      const d = distanciaParaEncuadrar(camara, medidas.medioAncho * (1 + desplazar * 2), medidas.medioAlto, 0.9);
      camara.position.set(0, objetivo.y + d * 0.2, d);
      camara.lookAt(objetivo);
      if (desplazar) camara.setViewOffset(ancho, alto, -desplazar * ancho, 0, ancho, alto);
      else camara.clearViewOffset();
    },
  });

  return { listo };
}
