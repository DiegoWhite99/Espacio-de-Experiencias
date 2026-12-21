import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Diver } from './Diver.js';
import { Vitrina } from './Vitrina.js';
import { crearEntorno } from './Entorno.js';

const suavizar = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const movimientoReducido = matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Escena 3D completa. Emite eventos:
 *   'progreso'  detail: 0..1 mientras carga
 *   'vitrina'   detail: índice de la vitrina tocada
 *   'diver'     cuando se toca a Diver
 */
export class Experiencia extends EventTarget {
  constructor(canvas, { proyectos, laboratorio }) {
    super();
    this.canvas = canvas;
    this.proyectos = proyectos;
    this.laboratorio = laboratorio;
    this.parada = 'entrada';
    this.tween = null;
    this.marco = { arriba: 0, abajo: 0, izquierda: 0, derecha: 0 };
    this.marcoActual = { ...this.marco };
    this.ultimoMovimiento = 0;
    this.tiempo = 0;
    this.muestrasRendimiento = [];

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.toneMappingExposure = 1.0;

    this.escena = new THREE.Scene();
    this.camara = new THREE.PerspectiveCamera(45, 1, 0.05, 60);

    this.controles = new OrbitControls(this.camara, canvas);
    this.controles.enableDamping = true;
    this.controles.dampingFactor = 0.08;
    this.controles.enablePan = false;
    this.controles.rotateSpeed = 0.55;
    this.controles.zoomSpeed = 0.6;
    this.controles.enabled = false;

    this.raycaster = new THREE.Raycaster();
    this.puntero = new THREE.Vector2();
  }

  async iniciar() {
    // Las etiquetas 3D se dibujan con la fuente de la marca: esperar a que cargue
    try {
      await Promise.race([
        Promise.all([
          document.fonts.load('700 84px "Space Grotesk"'),
          document.fonts.load('600 36px "Space Grotesk"'),
        ]),
        new Promise((r) => setTimeout(r, 2500)),
      ]);
    } catch { /* se usa la fuente del sistema */ }

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.escena.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.escena.environmentIntensity = 0.85;
    pmrem.dispose();

    this.entorno = crearEntorno(this.escena, this.laboratorio);

    this.diver = new Diver();
    this.escena.add(this.diver.grupo, this.diver.sombra);

    this.vitrinas = this.proyectos.map((p, i) => new Vitrina(p, i));
    this.ubicarVitrinas();
    for (const v of this.vitrinas) this.escena.add(v.grupo);
    this.zonasToque = [...this.vitrinas.map((v) => v.zonaToque), this.diver.zonaToque];

    // Cargar contenido de cada vitrina (imágenes / modelos)
    let listos = 0;
    const total = this.vitrinas.length + 1;
    const avanzar = () => this.dispatchEvent(new CustomEvent('progreso', { detail: ++listos / total }));
    avanzar();
    await Promise.all(this.vitrinas.map((v) => v.cargar().then(avanzar)));

    this.redimensionar(true);
    this.colocarEnParada('entrada');
    this.conectarEventos();
    this.renderer.compile(this.escena, this.camara);
    this.reloj = performance.now();
    this.renderer.setAnimationLoop(() => this.cuadro());
  }

  /** Distribuye las vitrinas en un arco detrás de Diver, mirando al centro. */
  ubicarVitrinas() {
    const n = this.vitrinas.length;
    const radio = 3.3;
    const centro = new THREE.Vector3(0, 0, 0.5);
    const separacion = n <= 2 ? 0.42 : 0.5;
    this.vitrinas.forEach((v, i) => {
      const a = (i - (n - 1) / 2) * separacion;
      v.grupo.position.set(centro.x + Math.sin(a) * radio, 0, centro.z - Math.cos(a) * radio);
      v.grupo.rotation.y = Math.atan2(centro.x - v.grupo.position.x, centro.z - v.grupo.position.z);
      v.normal = new THREE.Vector3().subVectors(centro, v.grupo.position).setY(0).normalize();
    });
  }

  // ------------------------------------------------------------------
  //  Cámara: paradas del recorrido
  // ------------------------------------------------------------------

  /** Calcula cámara, objetivo y posición de Diver para una parada. */
  calcularParada(parada) {
    const { w, h } = this.tam;
    const vertical = w / h < 0.85;
    const m = this.marco;
    const visW = Math.max(120, w - m.izquierda - m.derecha);
    const visH = Math.max(120, h - m.arriba - m.abajo);
    const tanV = Math.tan(THREE.MathUtils.degToRad(this.camara.fov / 2));
    const tanVEf = (tanV * visH) / h;
    const tanHEf = (tanV * visW) / h;
    const ajustar = (medioAncho, medioAlto, minimo) =>
      Math.max(medioAncho / (tanHEf * 0.92), medioAlto / (tanVEf * 0.92), minimo);

    if (parada === 'inicio' || parada === 'entrada') {
      const diver = new THREE.Vector3(0, 0, 0.3);
      const objetivo = new THREE.Vector3(0, 0.56, 0.3);
      const d = ajustar(0.42, 0.62, 2.1);
      const dir = new THREE.Vector3(0, 0.2, 1).normalize();
      const posicion = objetivo.clone().addScaledVector(dir, d);
      if (parada === 'entrada') posicion.add(new THREE.Vector3(0.8, 1.6, 3.2));
      return { posicion, objetivo, diver, escalaDiver: 1, presentando: 0 };
    }

    const v = this.vitrinas[parada];
    const P = v.grupo.position;
    const n = v.normal;
    const derecha = new THREE.Vector3(n.z, 0, -n.x);
    const lado = P.x < -0.01 ? 1 : P.x > 0.01 ? -1 : 1; // Diver se ubica del lado del centro
    // Diver se para al lado de la vitrina para presentarla (también en celular)
    const lat = vertical ? 0.62 : 0.74;
    const adelante = vertical ? 0.42 : 0.38;
    const diver = P.clone().addScaledVector(derecha, lado * lat).addScaledVector(n, adelante);
    const objetivo = P.clone().add(new THREE.Vector3(0, 1.15, 0)).addScaledVector(derecha, lado * (vertical ? 0.3 : 0.28));
    const d = ajustar(vertical ? 0.8 : 0.98, 1.02, 1.8);
    const dir = n.clone().add(new THREE.Vector3(0, 0.16, 0)).normalize();
    const posicion = objetivo.clone().addScaledVector(dir, d);
    return { posicion, objetivo, diver, escalaDiver: vertical ? 0.9 : 1, presentando: -lado };
  }

  colocarEnParada(parada) {
    const p = this.calcularParada(parada);
    this.parada = parada;
    this.camara.position.copy(p.posicion);
    this.controles.target.copy(p.objetivo);
    this.camara.lookAt(p.objetivo);
    const diver = parada === 'entrada' ? this.calcularParada('inicio').diver : p.diver;
    this.diver.colocar(diver, p.escalaDiver);
  }

  /** Viaja a una parada: 'inicio' o el índice de una vitrina. */
  irA(parada, { duracion = 1.7 } = {}) {
    const destino = this.calcularParada(parada);
    this.parada = parada;
    this.controles.enabled = false;
    this.diver.presentando = 0;
    this.diver.irA(destino.diver, destino.escalaDiver);
    this.tween = {
      desdePos: this.camara.position.clone(),
      desdeObj: this.controles.target.clone(),
      destino,
      t: 0,
      duracion: movimientoReducido ? 0.35 : duracion,
    };
  }

  /** Espacio que ocupa la interfaz (px) para encuadrar la escena en el área libre. */
  setMarco(marco) {
    const cambio = ['arriba', 'abajo', 'izquierda', 'derecha'].some((k) => Math.abs((marco[k] || 0) - this.marco[k]) > 8);
    this.marco = { arriba: 0, abajo: 0, izquierda: 0, derecha: 0, ...marco };
    if (cambio && this.parada !== 'entrada') this.reencuadrar();
  }

  reencuadrar() {
    if (this.tween) {
      this.tween.destino = this.calcularParada(this.parada);
      this.diver.irA(this.tween.destino.diver, this.tween.destino.escalaDiver);
    } else {
      this.irA(this.parada, { duracion: 0.9 });
    }
  }

  setHablando(valor) {
    if (this.diver) this.diver.hablando = valor;
  }

  // ------------------------------------------------------------------
  //  Interacción
  // ------------------------------------------------------------------

  conectarEventos() {
    const c = this.canvas;
    let inicio = null;
    c.addEventListener('pointerdown', (e) => {
      inicio = { x: e.clientX, y: e.clientY, t: performance.now() };
    });
    c.addEventListener('pointerup', (e) => {
      if (!inicio) return;
      const movido = Math.hypot(e.clientX - inicio.x, e.clientY - inicio.y);
      const rapido = performance.now() - inicio.t < 600;
      inicio = null;
      if (movido > 12 || !rapido) return;
      const golpe = this.tocar(e.clientX, e.clientY);
      if (!golpe) return;
      if (golpe.userData.vitrina) {
        this.dispatchEvent(new CustomEvent('vitrina', { detail: golpe.userData.vitrina.indice }));
      } else {
        this.dispatchEvent(new CustomEvent('diver'));
      }
    });
    c.addEventListener('pointermove', (e) => {
      const r = c.getBoundingClientRect();
      this.diver.puntero.set(((e.clientX - r.left) / r.width) * 2 - 1, -(((e.clientY - r.top) / r.height) * 2 - 1));
      this.ultimoMovimiento = performance.now();
      if (e.pointerType !== 'mouse') return;
      const golpe = this.tocar(e.clientX, e.clientY);
      this.vitrinaHover = golpe?.userData.vitrina ?? null;
      c.style.cursor = golpe ? 'pointer' : 'grab';
    });
    c.addEventListener('pointerleave', () => {
      this.vitrinaHover = null;
    });

    const ro = new ResizeObserver(() => this.redimensionar());
    ro.observe(document.documentElement);
  }

  tocar(x, y) {
    const r = this.canvas.getBoundingClientRect();
    this.puntero.set(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
    this.raycaster.setFromCamera(this.puntero, this.camara);
    const golpes = this.raycaster.intersectObjects(this.zonasToque, false);
    return golpes[0]?.object ?? null;
  }

  redimensionar(forzar = false) {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const anterior = this.tam;
    this.tam = { w, h };
    this.renderer.setSize(w, h, false);
    this.camara.aspect = w / h;
    this.camara.fov = w / h < 0.85 ? 55 : 45;
    this.aplicarMarco();
    if (forzar || !anterior) return;
    // Ignorar cambios pequeños de alto (barra de direcciones del celular)
    const cambioAncho = Math.abs(anterior.w - w) > 40;
    const cambioOrientacion = (anterior.w < anterior.h) !== (w < h);
    if ((cambioAncho || cambioOrientacion) && this.parada !== 'entrada') this.reencuadrar();
  }

  aplicarMarco() {
    const { w, h } = this.tam;
    const m = this.marcoActual;
    const x = (m.derecha - m.izquierda) / 2;
    const y = (m.abajo - m.arriba) / 2;
    this.camara.setViewOffset(w, h, x, y, w, h);
    this.camara.updateProjectionMatrix();
  }

  // ------------------------------------------------------------------
  //  Bucle de animación
  // ------------------------------------------------------------------

  cuadro() {
    const ahora = performance.now();
    const dtReal = Math.min((ahora - this.reloj) / 1000, 0.5);
    const dt = Math.min(dtReal, 0.1);
    this.reloj = ahora;
    this.tiempo += dt;
    const t = this.tiempo;

    // Suavizar el desplazamiento del encuadre
    let marcoCambio = false;
    for (const k of ['arriba', 'abajo', 'izquierda', 'derecha']) {
      const objetivo = this.marco[k];
      const actual = this.marcoActual[k];
      if (Math.abs(objetivo - actual) > 0.5) {
        this.marcoActual[k] = actual + (objetivo - actual) * (1 - Math.exp(-6 * dt));
        marcoCambio = true;
      } else if (actual !== objetivo) {
        this.marcoActual[k] = objetivo;
        marcoCambio = true;
      }
    }
    if (marcoCambio) this.aplicarMarco();

    // Viaje de cámara
    if (this.tween) {
      const tw = this.tween;
      tw.t = Math.min(1, tw.t + dtReal / tw.duracion);
      const e = suavizar(tw.t);
      this.camara.position.lerpVectors(tw.desdePos, tw.destino.posicion, e);
      this.camara.position.y += Math.sin(Math.PI * e) * 0.35 * Math.min(1, tw.desdePos.distanceTo(tw.destino.posicion) / 2);
      this.controles.target.lerpVectors(tw.desdeObj, tw.destino.objetivo, e);
      this.camara.lookAt(this.controles.target);
      if (tw.t >= 1) {
        this.tween = null;
        this.diver.presentando = tw.destino.presentando;
        this.limitarControles();
      }
    } else if (this.controles.enabled) {
      this.controles.update(dt);
    }

    // Si no hay puntero activo, Diver vuelve a mirar al frente
    if (ahora - this.ultimoMovimiento > 2500) this.diver.puntero.multiplyScalar(1 - Math.min(1, dt * 2));

    this.diver.update(t, dtReal, this.camara);
    for (const v of this.vitrinas) {
      v.setResaltado(v === this.vitrinaHover || this.parada === v.indice);
      v.update(t, dt);
    }
    this.entorno.update(t, dt);
    this.renderer.render(this.escena, this.camara);
    this.vigilarRendimiento(dt);
  }

  /** Tras llegar a una parada, permite mirar alrededor dentro de un rango. */
  limitarControles() {
    const c = this.controles;
    const off = new THREE.Vector3().subVectors(this.camara.position, c.target);
    const d = off.length();
    const az = Math.atan2(off.x, off.z);
    const polar = Math.acos(THREE.MathUtils.clamp(off.y / d, -1, 1));
    c.minAzimuthAngle = az - 0.6;
    c.maxAzimuthAngle = az + 0.6;
    c.minPolarAngle = Math.max(0.55, polar - 0.4);
    c.maxPolarAngle = Math.min(1.62, polar + 0.22);
    c.minDistance = d * 0.6;
    c.maxDistance = d * 1.45;
    c.enabled = true;
    c.update();
  }

  /** Si el equipo va lento, baja la resolución para mantener fluidez. */
  vigilarRendimiento(dt) {
    if (this.calidadAjustada || this.tiempo < 2) return;
    this.muestrasRendimiento.push(dt);
    if (this.muestrasRendimiento.length < 90) return;
    const promedio = this.muestrasRendimiento.reduce((a, b) => a + b, 0) / this.muestrasRendimiento.length;
    this.calidadAjustada = true;
    if (promedio > 1 / 35 && this.renderer.getPixelRatio() > 1) {
      this.renderer.setPixelRatio(1);
      this.renderer.setSize(this.tam.w, this.tam.h, false);
    }
  }
}
