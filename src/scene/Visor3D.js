import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

/**
 * Un solo lienzo WebGL transparente, fijo sobre la página, que dibuja cada
 * modelo 3D (Diver, robots) dentro del rectángulo de su elemento HTML.
 * La presentación es plana (HTML/CSS); solo los modelos son 3D.
 * Usar un único lienzo es mucho más liviano en celulares que uno por modelo.
 */
export class Visor3D {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.setScissorTest(true);
    this.renderer.autoClear = false; // las vistas pueden solaparse (Diver delante del robot)
    this.vistas = [];
    this.tiempo = 0;
    this.reloj = performance.now();
    this.muestras = [];

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.entorno = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();
  }

  /**
   * @param {{ elemento: HTMLElement, escena: THREE.Scene, camara: THREE.PerspectiveCamera,
   *           actualizar?: (t:number, dt:number, ancho:number, alto:number) => void, orden?: number }} vista
   *  orden: las vistas con orden mayor se dibujan encima.
   */
  agregar(vista) {
    vista.escena.environment = this.entorno;
    vista.escena.environmentIntensity = 0.9;
    vista.orden ??= 0;
    this.vistas.push(vista);
    this.vistas.sort((a, b) => a.orden - b.orden);
    return vista;
  }

  iniciar() {
    this.renderer.setAnimationLoop(() => this.cuadro());
  }

  cuadro() {
    const ahora = performance.now();
    const dt = Math.min((ahora - this.reloj) / 1000, 0.5);
    this.reloj = ahora;
    this.tiempo += Math.min(dt, 0.1);

    const w = window.innerWidth;
    const h = window.innerHeight;
    if (this.canvas.width !== Math.floor(w * this.renderer.getPixelRatio()) || this.canvas.height !== Math.floor(h * this.renderer.getPixelRatio())) {
      this.renderer.setSize(w, h, false);
    }

    this.renderer.setScissorTest(false);
    this.renderer.clear();
    this.renderer.setScissorTest(true);

    for (const v of this.vistas) {
      const r = v.elemento.getBoundingClientRect();
      const ancho = r.right - r.left;
      const alto = r.bottom - r.top;
      // No dibujar lo que está fuera de pantalla u oculto
      if (ancho < 2 || alto < 2 || r.bottom < 0 || r.top > h || r.right < 0 || r.left > w) continue;
      const abajo = h - r.bottom;
      this.renderer.setViewport(r.left, abajo, ancho, alto);
      this.renderer.setScissor(r.left, abajo, ancho, alto);
      v.camara.aspect = ancho / alto;
      v.actualizar?.(this.tiempo, dt, ancho, alto);
      v.camara.updateProjectionMatrix();
      this.renderer.clearDepth();
      this.renderer.render(v.escena, v.camara);
    }
    this.vigilarRendimiento(dt);
  }

  /** Si el equipo va lento, baja la resolución para mantener fluidez. */
  vigilarRendimiento(dt) {
    if (this.calidadAjustada || this.tiempo < 2) return;
    this.muestras.push(dt);
    if (this.muestras.length < 90) return;
    this.calidadAjustada = true;
    const promedio = this.muestras.reduce((a, b) => a + b, 0) / this.muestras.length;
    if (promedio > 1 / 35 && this.renderer.getPixelRatio() > 1) this.renderer.setPixelRatio(1);
  }
}

/** Luces de estudio para cada modelo. */
export function iluminar(escena) {
  escena.add(new THREE.HemisphereLight('#ffffff', '#b9c6d8', 1.3));
  const principal = new THREE.DirectionalLight('#ffffff', 2.2);
  principal.position.set(2, 4, 4);
  escena.add(principal);
  const relleno = new THREE.DirectionalLight('#cfe6ff', 0.9);
  relleno.position.set(-3, 2, 2);
  escena.add(relleno);
  const contraluz = new THREE.DirectionalLight('#9fdcff', 1.1);
  contraluz.position.set(0, 3, -4);
  escena.add(contraluz);
}

/** Distancia de cámara para que una caja (medio ancho × medio alto) quepa en la vista. */
export function distanciaParaEncuadrar(camara, medioAncho, medioAlto, margen = 0.9) {
  const tanV = Math.tan(THREE.MathUtils.degToRad(camara.fov / 2));
  return Math.max(medioAlto / (tanV * margen), medioAncho / (tanV * camara.aspect * margen));
}
