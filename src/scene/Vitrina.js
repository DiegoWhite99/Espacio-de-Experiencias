import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { texturaEtiqueta, texturaNumero, texturaRadial, texturaVertical } from './texturas.js';
import { crearRobotEjemplo } from './RobotEjemplo.js';

// Medidas (metros)
const ALTO_PEDESTAL = 0.8;
const ANCHO = 0.74;
const ALTO_VIDRIO = 0.95;
const BASE_CONTENIDO = ALTO_PEDESTAL + 0.035;
const MAX_ANCHO = 0.56;
const MAX_ALTO = 0.78;

export const ALTURA_CENTRO_VITRINA = ALTO_PEDESTAL + ALTO_VIDRIO / 2;
export const ALTURA_ETIQUETA = ALTO_PEDESTAL + ALTO_VIDRIO + 0.3;

/**
 * Una vitrina: pedestal, caja de vidrio, luz interior, plataforma giratoria,
 * etiqueta flotante y el robot (imagen, modelo GLB o robot de ejemplo).
 */
export class Vitrina {
  constructor(proyecto, indice) {
    this.proyecto = proyecto;
    this.indice = indice;
    this.color = new THREE.Color(proyecto.color);
    this.grupo = new THREE.Group();
    this.grupo.name = `vitrina-${proyecto.id}`;
    this.contenido = new THREE.Group();
    this.contenido.position.y = BASE_CONTENIDO;
    this.grupo.add(this.contenido);
    this.animarContenido = null;
    this.mezclador = null;
    this.modo = 'giro';
    this.resaltado = 0;
    this.resaltadoObjetivo = 0;
    this.construir();
  }

  construir() {
    const { color } = this;
    const blanco = new THREE.MeshStandardMaterial({ color: '#f4f6fa', roughness: 0.42, metalness: 0.05 });
    const metal = new THREE.MeshStandardMaterial({ color: '#aab2bd', roughness: 0.28, metalness: 0.85 });
    const acento = new THREE.MeshStandardMaterial({ color, roughness: 0.35, metalness: 0.25 });
    this.matLuz = new THREE.MeshBasicMaterial({ color: color.clone().lerp(new THREE.Color('#ffffff'), 0.35), toneMapped: false });

    // Pedestal
    const pedestal = new THREE.Mesh(new RoundedBoxGeometry(ANCHO + 0.08, ALTO_PEDESTAL, ANCHO + 0.08, 4, 0.04), blanco);
    pedestal.position.y = ALTO_PEDESTAL / 2;
    this.grupo.add(pedestal);
    const zocalo = new THREE.Mesh(new RoundedBoxGeometry(ANCHO + 0.1, 0.06, ANCHO + 0.1, 3, 0.02), acento);
    zocalo.position.y = 0.03;
    this.grupo.add(zocalo);
    const franja = new THREE.Mesh(new THREE.BoxGeometry(ANCHO + 0.086, 0.014, ANCHO + 0.086), this.matLuz);
    franja.position.y = ALTO_PEDESTAL - 0.05;
    this.grupo.add(franja);

    // Número del proyecto en el frente
    const numero = new THREE.Mesh(
      new THREE.PlaneGeometry(0.34, 0.34),
      new THREE.MeshBasicMaterial({
        map: texturaNumero(String(this.indice + 1).padStart(2, '0'), `#${color.getHexString()}`),
        transparent: true,
        toneMapped: false,
      }),
    );
    numero.position.set(0, ALTO_PEDESTAL * 0.48, (ANCHO + 0.08) / 2 + 0.002);
    this.grupo.add(numero);

    // Plataforma giratoria
    this.plataforma = new THREE.Group();
    this.plataforma.position.y = ALTO_PEDESTAL;
    const disco = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.32, 0.035, 48), metal);
    disco.position.y = 0.0175;
    this.plataforma.add(disco);
    const aro = new THREE.Mesh(new THREE.TorusGeometry(0.305, 0.006, 8, 64), this.matLuz);
    aro.rotation.x = Math.PI / 2;
    aro.position.y = 0.036;
    this.plataforma.add(aro);
    this.grupo.add(this.plataforma);

    // Vidrio
    const vidrio = new THREE.Mesh(
      new THREE.BoxGeometry(ANCHO, ALTO_VIDRIO, ANCHO),
      new THREE.MeshPhysicalMaterial({
        color: '#e6f4ff',
        metalness: 0,
        roughness: 0.04,
        transparent: true,
        opacity: 0.16,
        envMapIntensity: 1.6,
        clearcoat: 1,
        clearcoatRoughness: 0.03,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    vidrio.position.y = ALTO_PEDESTAL + ALTO_VIDRIO / 2;
    vidrio.renderOrder = 3;
    this.grupo.add(vidrio);

    // Marco metálico (postes verticales)
    const geoPoste = new THREE.BoxGeometry(0.018, ALTO_VIDRIO, 0.018);
    for (const x of [-1, 1]) {
      for (const z of [-1, 1]) {
        const poste = new THREE.Mesh(geoPoste, metal);
        poste.position.set((x * ANCHO) / 2, ALTO_PEDESTAL + ALTO_VIDRIO / 2, (z * ANCHO) / 2);
        this.grupo.add(poste);
      }
    }

    // Tapa con luz
    const tapa = new THREE.Mesh(new RoundedBoxGeometry(ANCHO + 0.06, 0.07, ANCHO + 0.06, 3, 0.025), blanco);
    tapa.position.y = ALTO_PEDESTAL + ALTO_VIDRIO + 0.035;
    this.grupo.add(tapa);
    const lampara = new THREE.Mesh(new THREE.CircleGeometry(0.16, 40), this.matLuz);
    lampara.rotation.x = Math.PI / 2;
    lampara.position.y = ALTO_PEDESTAL + ALTO_VIDRIO - 0.001;
    this.grupo.add(lampara);

    // Cono de luz suave
    this.cono = new THREE.Mesh(
      new THREE.CylinderGeometry(0.15, 0.32, ALTO_VIDRIO - 0.04, 40, 1, true),
      new THREE.MeshBasicMaterial({
        color: color.clone().lerp(new THREE.Color('#ffffff'), 0.3),
        alphaMap: texturaVertical([[0, 'rgba(255,255,255,0.55)'], [1, 'rgba(255,255,255,0)']]),
        transparent: true,
        opacity: 0.35,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
      }),
    );
    this.cono.position.y = ALTO_PEDESTAL + ALTO_VIDRIO / 2;
    this.cono.renderOrder = 2;
    this.grupo.add(this.cono);

    const luz = new THREE.PointLight(color.clone().lerp(new THREE.Color('#ffffff'), 0.5), 1.2, 1.6, 1.5);
    luz.position.y = ALTO_PEDESTAL + ALTO_VIDRIO - 0.12;
    this.grupo.add(luz);

    // Sombra de contacto
    const sombra = new THREE.Mesh(
      new THREE.PlaneGeometry(1.7, 1.7),
      new THREE.MeshBasicMaterial({
        map: texturaRadial([[0, 'rgba(30,45,70,0.5)'], [0.42, 'rgba(30,45,70,0.3)'], [1, 'rgba(30,45,70,0)']]),
        transparent: true,
        depthWrite: false,
      }),
    );
    sombra.rotation.x = -Math.PI / 2;
    sombra.position.y = 0.003;
    this.grupo.add(sombra);

    // Etiqueta flotante
    this.etiqueta = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: texturaEtiqueta(this.proyecto.nombre, 'TOCA PARA CONOCERLO', `#${color.getHexString()}`),
        transparent: true,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    this.etiqueta.scale.set(0.96, 0.24, 1);
    this.etiqueta.position.y = ALTURA_ETIQUETA;
    this.etiqueta.renderOrder = 5;
    this.grupo.add(this.etiqueta);

    // Zona de toque (invisible) que cubre toda la vitrina
    this.zonaToque = new THREE.Mesh(
      new THREE.BoxGeometry(ANCHO + 0.2, ALTURA_ETIQUETA + 0.2, ANCHO + 0.2),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    this.zonaToque.position.y = (ALTURA_ETIQUETA + 0.2) / 2;
    this.zonaToque.userData.vitrina = this;
    this.grupo.add(this.zonaToque);
  }

  /** Carga el contenido: modelo GLB, imagen, o robot de ejemplo. */
  async cargar() {
    const { modelo, imagen } = this.proyecto;
    try {
      if (modelo) return await this.cargarModelo(modelo);
      if (imagen) return await this.cargarImagen(imagen);
    } catch (err) {
      console.warn(`[Vitrina] No se pudo cargar el contenido de "${this.proyecto.nombre}". Se usará un robot de ejemplo.`, err);
    }
    this.usarEjemplo();
  }

  usarEjemplo() {
    const robot = crearRobotEjemplo(this.indice, this.color);
    this.contenido.add(robot.grupo);
    this.animarContenido = robot.update;
    this.modo = 'giro';
  }

  async cargarModelo(url) {
    const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
    const gltf = await new GLTFLoader().loadAsync(url);
    const modelo = gltf.scene;
    const caja = new THREE.Box3().setFromObject(modelo);
    const tam = caja.getSize(new THREE.Vector3());
    const escala = Math.min(MAX_ANCHO / tam.x, MAX_ALTO / tam.y, MAX_ANCHO / tam.z) * (this.proyecto.escalaModelo ?? 1);
    modelo.scale.setScalar(escala);
    caja.setFromObject(modelo);
    const centro = caja.getCenter(new THREE.Vector3());
    modelo.position.x -= centro.x;
    modelo.position.z -= centro.z;
    modelo.position.y -= caja.min.y;
    this.contenido.add(modelo);
    if (gltf.animations?.length) {
      this.mezclador = new THREE.AnimationMixer(modelo);
      for (const clip of gltf.animations) this.mezclador.clipAction(clip).play();
    }
    this.modo = 'giro';
  }

  async cargarImagen(url) {
    const textura = await new THREE.TextureLoader().loadAsync(url);
    textura.colorSpace = THREE.SRGBColorSpace;
    textura.anisotropy = 8;
    const img = textura.image;
    const aspecto = img.width / img.height;
    let alto = MAX_ALTO;
    let ancho = alto * aspecto;
    if (ancho > MAX_ANCHO + 0.06) {
      ancho = MAX_ANCHO + 0.06;
      alto = ancho / aspecto;
    }
    const transparente = tieneTransparencia(img);
    const soporte = new THREE.Group();
    const plano = new THREE.Mesh(
      new THREE.PlaneGeometry(ancho, alto),
      new THREE.MeshBasicMaterial({
        map: textura,
        transparent: transparente,
        alphaTest: transparente ? 0.04 : 0,
        side: THREE.DoubleSide,
        toneMapped: false,
      }),
    );
    plano.position.y = alto / 2 + 0.02;
    soporte.add(plano);

    if (!transparente) {
      // Foto con fondo: se presenta como una pantalla enmarcada
      const marco = new THREE.Mesh(
        new RoundedBoxGeometry(ancho + 0.035, alto + 0.035, 0.02, 3, 0.012),
        new THREE.MeshStandardMaterial({ color: '#e9edf3', roughness: 0.3, metalness: 0.4 }),
      );
      marco.position.set(0, plano.position.y, -0.012);
      soporte.add(marco);
      const brillo = new THREE.Mesh(new THREE.PlaneGeometry(ancho + 0.05, alto + 0.05), this.matLuz);
      brillo.position.set(0, plano.position.y, -0.024);
      soporte.add(brillo);
    }
    this.contenido.add(soporte);
    this.modo = 'vaiven'; // una imagen no gira completa: se balancea
  }

  setResaltado(activo) {
    this.resaltadoObjetivo = activo ? 1 : 0;
  }

  update(t, dt) {
    this.resaltado += (this.resaltadoObjetivo - this.resaltado) * (1 - Math.exp(-8 * dt));
    if (this.modo === 'giro') this.contenido.rotation.y += dt * 0.45;
    else this.contenido.rotation.y = Math.sin(t * 0.6 + this.indice) * 0.42;
    this.contenido.position.y = BASE_CONTENIDO + 0.01 + Math.sin(t * 1.4 + this.indice) * 0.012;
    this.plataforma.rotation.y = this.contenido.rotation.y;
    this.animarContenido?.(t);
    this.mezclador?.update(dt);
    this.etiqueta.position.y = ALTURA_ETIQUETA + Math.sin(t * 1.2 + this.indice * 2) * 0.02 + this.resaltado * 0.04;
    const s = 1 + this.resaltado * 0.08;
    this.etiqueta.scale.set(0.96 * s, 0.24 * s, 1);
    this.cono.material.opacity = 0.32 + this.resaltado * 0.25 + Math.sin(t * 2 + this.indice) * 0.04;
  }
}

/** ¿La imagen tiene fondo transparente? (revisa los bordes) */
function tieneTransparencia(img) {
  try {
    const c = document.createElement('canvas');
    c.width = 32;
    c.height = 32;
    const g = c.getContext('2d');
    g.drawImage(img, 0, 0, 32, 32);
    const d = g.getImageData(0, 0, 32, 32).data;
    let transparentes = 0;
    for (let i = 0; i < 32; i++) {
      for (const [x, y] of [[i, 0], [i, 31], [0, i], [31, i]]) {
        if (d[(y * 32 + x) * 4 + 3] < 200) transparentes++;
      }
    }
    return transparentes > 12;
  } catch {
    return false;
  }
}
