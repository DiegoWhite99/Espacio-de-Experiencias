import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

/**
 * Robots del laboratorio modelados en 3D a partir de sus fotos.
 * Cada función devuelve { grupo, update(t), piso?, caja? }:
 *   grupo  → el robot, apoyado en y = 0 y mirando hacia +z
 *   piso   → efectos sobre el piso que no giran con el robot
 *   caja   → medidas para encuadrar { medioAncho, alto } (opcional)
 */
export const FIGURAS = { develery: crearDevelery, bang: crearBang };

function lienzo(ancho, alto) {
  const c = document.createElement('canvas');
  c.width = ancho;
  c.height = alto;
  return [c, c.getContext('2d')];
}

function redondeado(g, x, y, w, h, r) {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
}

/* ============================================================
 *  DELIVERY — robot de entregas con rutas autónomas
 *  Cuerpo color crema impreso en 3D, borde y chasis negros,
 *  barra de cámaras al frente y ruedas grandes translúcidas.
 * ============================================================ */
function crearDevelery() {
  const g = new THREE.Group();
  const crema = new THREE.MeshStandardMaterial({ color: '#f2efe7', roughness: 0.62, metalness: 0.02 });
  const cremaInterior = new THREE.MeshStandardMaterial({ color: '#dcd7cc', roughness: 0.8 });
  const negro = new THREE.MeshStandardMaterial({ color: '#202328', roughness: 0.55, metalness: 0.15 });
  const negroMate = new THREE.MeshStandardMaterial({ color: '#16181c', roughness: 0.8 });
  const metal = new THREE.MeshStandardMaterial({ color: '#b9bec6', roughness: 0.3, metalness: 0.9 });
  const vidrio = new THREE.MeshStandardMaterial({ color: '#0d1420', roughness: 0.08, metalness: 0.6 });
  const llantaMat = new THREE.MeshStandardMaterial({ color: '#d9ddc8', roughness: 0.25, metalness: 0, transparent: true, opacity: 0.78 });

  const ANCHO = 0.46;
  const LARGO = 0.6;

  // Cuerpo (caja de carga)
  const cuerpo = new THREE.Mesh(new RoundedBoxGeometry(ANCHO, 0.3, LARGO, 6, 0.075), crema);
  cuerpo.position.y = 0.245;
  g.add(cuerpo);
  // Fondo de la caja (se ve por arriba)
  const fondo = new THREE.Mesh(new RoundedBoxGeometry(ANCHO - 0.07, 0.02, LARGO - 0.07, 3, 0.03), cremaInterior);
  fondo.position.y = 0.392;
  g.add(fondo);

  // Borde superior negro (como un parachoques alrededor de la abertura)
  const borde = new THREE.Group();
  const grosor = 0.035;
  const piezas = [
    [ANCHO + 0.01, LARGO / 2 - grosor / 2 + 0.005, 0],
    [ANCHO + 0.01, -(LARGO / 2 - grosor / 2 + 0.005), 0],
    [LARGO - 0.04, ANCHO / 2 - grosor / 2 + 0.005, Math.PI / 2],
    [LARGO - 0.04, -(ANCHO / 2 - grosor / 2 + 0.005), Math.PI / 2],
  ];
  for (const [largo, desplazar, giro] of piezas) {
    const p = new THREE.Mesh(new RoundedBoxGeometry(largo, 0.042, grosor + 0.012, 3, 0.014), negro);
    p.rotation.y = giro;
    if (giro) p.position.x = desplazar;
    else p.position.z = desplazar;
    borde.add(p);
  }
  borde.position.y = 0.412;
  g.add(borde);

  // Chasis inferior y faldón delantero
  const chasis = new THREE.Mesh(new RoundedBoxGeometry(ANCHO - 0.04, 0.1, LARGO - 0.02, 3, 0.02), negroMate);
  chasis.position.y = 0.085;
  g.add(chasis);
  const falda = new THREE.Mesh(new RoundedBoxGeometry(ANCHO - 0.1, 0.07, 0.03, 3, 0.01), negro);
  falda.position.set(0, 0.09, LARGO / 2 - 0.005);
  g.add(falda);
  const ranura = new THREE.Mesh(new THREE.BoxGeometry(ANCHO - 0.16, 0.006, 0.01), negroMate);
  ranura.position.set(0, 0.1, LARGO / 2 + 0.012);
  g.add(ranura);

  // Barra de cámaras al frente (tres lentes)
  const barra = new THREE.Mesh(new RoundedBoxGeometry(0.21, 0.048, 0.03, 4, 0.022), negro);
  barra.position.set(0.04, 0.2, LARGO / 2 + 0.002);
  g.add(barra);
  const luces = [];
  for (const x of [-0.065, 0.025, 0.06]) {
    const lente = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.01, 20), vidrio);
    lente.rotation.x = Math.PI / 2;
    lente.position.set(0.04 + x, 0.203, LARGO / 2 + 0.018);
    g.add(lente);
    const brillo = new THREE.Mesh(new THREE.CircleGeometry(0.004, 12), new THREE.MeshBasicMaterial({ color: '#7fdcff', toneMapped: false }));
    brillo.position.set(0.04 + x + 0.003, 0.207, LARGO / 2 + 0.0235);
    g.add(brillo);
    luces.push(brillo);
  }

  // Ruedas grandes (adelante) con llanta translúcida
  const ruedas = [];
  for (const lado of [-1, 1]) {
    const rueda = new THREE.Group();
    rueda.position.set(lado * (ANCHO / 2 + 0.02), 0.095, LARGO / 2 - 0.12);
    const llanta = new THREE.Mesh(new THREE.TorusGeometry(0.072, 0.024, 16, 40), llantaMat);
    llanta.rotation.y = Math.PI / 2;
    rueda.add(llanta);
    const disco = new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.066, 0.05, 36), llantaMat);
    disco.rotation.z = Math.PI / 2;
    rueda.add(disco);
    const tapa = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.06, 0.03, 36), negro);
    tapa.rotation.z = Math.PI / 2;
    tapa.position.x = lado * 0.022;
    rueda.add(tapa);
    const centro = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.034, 20), negroMate);
    centro.rotation.z = Math.PI / 2;
    centro.position.x = lado * 0.026;
    rueda.add(centro);
    const soporte = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.05, 0.09), metal);
    soporte.position.set(lado * (ANCHO / 2 - 0.01), 0.095, LARGO / 2 - 0.12);
    g.add(soporte);
    g.add(rueda);
    ruedas.push(rueda);
  }
  // Ruedas locas atrás
  for (const lado of [-1, 1]) {
    const loca = new THREE.Mesh(new THREE.SphereGeometry(0.035, 16, 12), negroMate);
    loca.position.set(lado * 0.15, 0.035, -LARGO / 2 + 0.08);
    g.add(loca);
  }

  // Lo que lleva: bebidas y un snack
  const carga = new THREE.Group();
  const vaso = (x, z, color, alto = 0.13) => {
    const v = new THREE.Group();
    const cuerpoVaso = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.027, alto, 24), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.4 }));
    cuerpoVaso.position.y = alto / 2;
    v.add(cuerpoVaso);
    const faja = new THREE.Mesh(new THREE.CylinderGeometry(0.0355, 0.031, alto * 0.38, 24), new THREE.MeshStandardMaterial({ color, roughness: 0.5 }));
    faja.position.y = alto * 0.45;
    v.add(faja);
    const tapaVaso = new THREE.Mesh(new THREE.CylinderGeometry(0.039, 0.037, 0.014, 24), new THREE.MeshStandardMaterial({ color: '#e8e2d6', roughness: 0.4 }));
    tapaVaso.position.y = alto + 0.005;
    v.add(tapaVaso);
    const pitillo = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.07, 8), new THREE.MeshStandardMaterial({ color: '#4fc9f0', roughness: 0.4 }));
    pitillo.position.set(0.01, alto + 0.04, 0);
    pitillo.rotation.z = -0.15;
    v.add(pitillo);
    v.position.set(x, 0.4, z);
    return v;
  };
  carga.add(vaso(-0.09, 0.1, '#6b9ae0'), vaso(0.07, 0.14, '#36c2ea', 0.115));
  const botella = new THREE.Group();
  const cuerpoBotella = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.15, 24), new THREE.MeshStandardMaterial({ color: '#9fe3c8', roughness: 0.1, transparent: true, opacity: 0.85 }));
  cuerpoBotella.position.y = 0.075;
  botella.add(cuerpoBotella);
  const cuello = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.03, 0.04, 20), cuerpoBotella.material);
  cuello.position.y = 0.17;
  botella.add(cuello);
  const tapon = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.016, 16), new THREE.MeshStandardMaterial({ color: '#1fae7a', roughness: 0.4 }));
  tapon.position.y = 0.198;
  botella.add(tapon);
  botella.position.set(0.02, 0.4, -0.08);
  carga.add(botella);
  const caja = new THREE.Mesh(new RoundedBoxGeometry(0.13, 0.06, 0.1, 3, 0.012), new THREE.MeshStandardMaterial({ color: '#f0b45a', roughness: 0.6 }));
  caja.position.set(-0.1, 0.43, -0.13);
  caja.rotation.y = 0.3;
  carga.add(caja);
  g.add(carga);

  // Pulso del sensor sobre el piso: así «ve» el camino para navegar solo
  const piso = new THREE.Group();
  const pulsos = [0, 1, 2].map(() => {
    const anillo = new THREE.Mesh(
      new THREE.RingGeometry(0.97, 1, 64),
      new THREE.MeshBasicMaterial({ color: '#4fc9f0', transparent: true, opacity: 0, depthWrite: false, toneMapped: false }),
    );
    anillo.rotation.x = -Math.PI / 2;
    anillo.position.y = 0.045;
    piso.add(anillo);
    return anillo;
  });

  function update(t) {
    for (const r of ruedas) r.rotation.x = t * 2.2;
    carga.position.y = Math.abs(Math.sin(t * 4.4)) * 0.002;
    const parpadeo = 0.6 + Math.sin(t * 3) * 0.4;
    for (const l of luces) l.material.color.setRGB(0.5 * parpadeo, 0.86 * parpadeo, 1);
    pulsos.forEach((anillo, i) => {
      const fase = (t * 0.45 + i / 3) % 1;
      const radio = 0.3 + fase * 0.42;
      anillo.scale.setScalar(radio);
      anillo.material.opacity = (1 - fase) * 0.55 * Math.min(1, fase * 6);
    });
  }

  return { grupo: g, update, piso };
}

/* ============================================================
 *  BANG — robot agéntico multiservicio
 *  Esfera blanca con domo translúcido, pantalla táctil, altavoces y
 *  base con anillo de luz. Cambia de agente: BANG (ágil), Harmonía
 *  (psicología) y Santa-CUN (Navidad, con gorro para la novena).
 * ============================================================ */
const AGENTES = [
  { nombre: 'BANG', detalle: 'Trabajo ágil', color: '#3f86d8', fondo: ['#1c4f8f', '#2f7fd0'], luz: '#4fb4ff' },
  { nombre: 'Harmonía', detalle: 'Psicología', color: '#23a89b', fondo: ['#13756d', '#2fb5a6'], luz: '#4fe0c8' },
  { nombre: 'Santa-CUN', detalle: 'Navidad', color: '#d23a3a', fondo: ['#9c1f24', '#d8423d'], luz: '#ff6b5e' },
];

function crearBang() {
  const g = new THREE.Group();
  const R = 0.2;
  const CENTRO = 0.25;
  const blanco = new THREE.MeshPhysicalMaterial({ color: '#e2e6eb', roughness: 0.42, metalness: 0, clearcoat: 0.45, clearcoatRoughness: 0.3 });
  const plata = new THREE.MeshStandardMaterial({ color: '#c3c9d2', roughness: 0.22, metalness: 0.95 });
  const negro = new THREE.MeshStandardMaterial({ color: '#15181d', roughness: 0.35, metalness: 0.2 });

  // Base de soporte y carga
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.215, 0.075, 64), blanco);
  base.position.y = 0.0375;
  g.add(base);
  const aroPlata = new THREE.Mesh(new THREE.TorusGeometry(0.192, 0.007, 10, 80), plata);
  aroPlata.rotation.x = Math.PI / 2;
  aroPlata.position.y = 0.072;
  g.add(aroPlata);
  const aroLuz = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.006, 10, 80), new THREE.MeshBasicMaterial({ color: '#4fb4ff', toneMapped: false }));
  aroLuz.rotation.x = Math.PI / 2;
  aroLuz.position.y = 0.077;
  g.add(aroLuz);
  const tapaBase = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.004, 64), new THREE.MeshStandardMaterial({ color: '#e9edf2', roughness: 0.4 }));
  tapaBase.position.y = 0.076;
  g.add(tapaBase);

  const cuerpo = new THREE.Group();
  cuerpo.position.y = CENTRO;
  g.add(cuerpo);

  // Esfera
  const esfera = new THREE.Mesh(new THREE.SphereGeometry(R, 64, 48), blanco);
  cuerpo.add(esfera);

  // Domo translúcido (lado derecho, hacia atrás)
  const domo = new THREE.Mesh(
    new THREE.SphereGeometry(R * 1.018, 48, 32, -0.35, 1.9, 0.22 * Math.PI, 0.6 * Math.PI),
    new THREE.MeshPhysicalMaterial({ color: '#c6d1dc', roughness: 0.3, metalness: 0, transparent: true, opacity: 0.8, clearcoat: 0.6, depthWrite: false }),
  );
  cuerpo.add(domo);
  const resplandor = new THREE.Mesh(
    new THREE.SphereGeometry(R * 0.985, 32, 24, -0.25, 1.7, 0.26 * Math.PI, 0.52 * Math.PI),
    new THREE.MeshBasicMaterial({ color: '#bfe6ff', transparent: true, opacity: 0.25, toneMapped: false, depthWrite: false }),
  );
  cuerpo.add(resplandor);

  // Rejillas de altavoz y logo «D» (textura sobre un casquete del frente)
  const [ct, gt] = lienzo(1024, 1024);
  gt.fillStyle = '#626a75';
  const rejilla = (x0, y0, w, h, paso = 30, radio = 9.5) => {
    for (let y = y0; y < y0 + h; y += paso) for (let x = x0; x < x0 + w; x += paso) {
      gt.beginPath();
      gt.arc(x, y, radio, 0, Math.PI * 2);
      gt.fill();
    }
  };
  rejilla(290, 95, 150, 165);
  rejilla(600, 95, 150, 165);
  rejilla(235, 765, 240, 170);
  rejilla(545, 765, 240, 170);
  // Logo D
  gt.lineWidth = 40;
  gt.strokeStyle = '#4f5662';
  gt.lineCap = 'round';
  gt.beginPath();
  gt.moveTo(470, 95);
  gt.lineTo(470, 255);
  gt.moveTo(470, 95);
  gt.arc(500, 175, 80, -Math.PI / 2, Math.PI / 2);
  gt.lineTo(470, 255);
  gt.stroke();
  gt.beginPath();
  gt.arc(508, 175, 18, 0, Math.PI * 2);
  gt.fillStyle = '#4f5662';
  gt.fill();
  const texRejillas = new THREE.CanvasTexture(ct);
  texRejillas.colorSpace = THREE.SRGBColorSpace;
  texRejillas.anisotropy = 8;
  const ANCHO_FRENTE = 1.7;
  const frente = new THREE.Mesh(
    new THREE.SphereGeometry(R * 1.002, 64, 48, Math.PI / 2 - ANCHO_FRENTE / 2, ANCHO_FRENTE, 0.12 * Math.PI, 0.76 * Math.PI),
    new THREE.MeshStandardMaterial({ map: texRejillas, transparent: true, roughness: 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }),
  );
  frente.rotation.y = 0; // centrado en +z
  cuerpo.add(frente);

  // Pantalla táctil
  const pantallaGrupo = new THREE.Group();
  pantallaGrupo.position.set(-0.01, 0.005, R * 0.9);
  cuerpo.add(pantallaGrupo);
  const marco = new THREE.Mesh(new RoundedBoxGeometry(0.205, 0.135, 0.05, 4, 0.016), negro);
  pantallaGrupo.add(marco);
  const [cp, gp] = lienzo(640, 400);
  const texPantalla = new THREE.CanvasTexture(cp);
  texPantalla.colorSpace = THREE.SRGBColorSpace;
  texPantalla.anisotropy = 8;
  const pantalla = new THREE.Mesh(new THREE.PlaneGeometry(0.188, 0.118), new THREE.MeshBasicMaterial({ map: texPantalla, toneMapped: false }));
  pantalla.position.z = 0.0255;
  pantallaGrupo.add(pantalla);

  function dibujarPantalla(activo, parpadeo = 1) {
    const W = 640, H = 400;
    const fondo = gp.createLinearGradient(0, 0, 0, H);
    fondo.addColorStop(0, '#0f1a2c');
    fondo.addColorStop(1, '#1b2d4a');
    gp.fillStyle = fondo;
    gp.fillRect(0, 0, W, H);
    gp.fillStyle = 'rgba(255,255,255,0.55)';
    gp.font = '600 22px system-ui, sans-serif';
    gp.fillText('Elige tu agente', 24, 40);
    const ancho = 184, alto = 300, y = 70;
    AGENTES.forEach((a, i) => {
      const x = 24 + i * (ancho + 12);
      const sel = i === activo;
      const grad = gp.createLinearGradient(0, y, 0, y + alto);
      grad.addColorStop(0, a.fondo[0]);
      grad.addColorStop(1, a.fondo[1]);
      gp.globalAlpha = sel ? 1 : 0.45;
      redondeado(gp, x, y, ancho, alto, 18);
      gp.fillStyle = grad;
      gp.fill();
      if (sel) {
        gp.lineWidth = 6;
        gp.strokeStyle = '#ffffff';
        gp.stroke();
      }
      // Carita del agente
      const cx = x + ancho / 2, cy = y + 112;
      if (i === 2) {
        // Santa: cara, barba y gorro
        gp.fillStyle = '#ffffff';
        gp.beginPath(); gp.arc(cx, cy + 22, 52, 0, Math.PI); gp.fill();
        gp.fillStyle = '#f6c9a8';
        gp.beginPath(); gp.arc(cx, cy, 40, 0, Math.PI * 2); gp.fill();
        gp.fillStyle = '#ffffff';
        gp.beginPath(); gp.ellipse(cx, cy + 34, 50, 30, 0, 0, Math.PI); gp.fill();
        gp.fillStyle = '#c4161c';
        gp.beginPath(); gp.moveTo(cx - 44, cy - 22); gp.quadraticCurveTo(cx + 10, cy - 100, cx + 52, cy - 52); gp.lineTo(cx + 44, cy - 22); gp.fill();
        gp.fillStyle = '#ffffff';
        redondeado(gp, cx - 50, cy - 30, 100, 18, 9); gp.fill();
        gp.beginPath(); gp.arc(cx + 54, cy - 54, 11, 0, Math.PI * 2); gp.fill();
        gp.fillStyle = '#2b2b2b';
        gp.beginPath(); gp.arc(cx - 14, cy - 2, 5, 0, Math.PI * 2); gp.arc(cx + 14, cy - 2, 5, 0, Math.PI * 2); gp.fill();
      } else {
        gp.fillStyle = '#eef3f8';
        redondeado(gp, cx - 52, cy - 44, 104, 88, 34); gp.fill();
        gp.fillStyle = '#16213a';
        redondeado(gp, cx - 40, cy - 30, 80, 56, 24); gp.fill();
        gp.fillStyle = a.luz;
        if (i === 1) {
          // Harmonía: ojos cerrados y sonrisa tranquila
          gp.lineWidth = 6; gp.strokeStyle = a.luz; gp.lineCap = 'round';
          gp.beginPath(); gp.arc(cx - 17, cy - 6, 9, Math.PI * 0.15, Math.PI * 0.85); gp.stroke();
          gp.beginPath(); gp.arc(cx + 17, cy - 6, 9, Math.PI * 0.15, Math.PI * 0.85); gp.stroke();
          gp.beginPath(); gp.arc(cx, cy + 4, 12, Math.PI * 0.2, Math.PI * 0.8); gp.stroke();
        } else {
          const h = 16 * parpadeo;
          redondeado(gp, cx - 25, cy - 4 - h / 2, 14, Math.max(2, h), 6); gp.fill();
          redondeado(gp, cx + 11, cy - 4 - h / 2, 14, Math.max(2, h), 6); gp.fill();
        }
        gp.strokeStyle = '#eef3f8'; gp.lineWidth = 4;
        gp.beginPath(); gp.moveTo(cx, cy - 44); gp.lineTo(cx, cy - 62); gp.stroke();
        gp.fillStyle = a.luz;
        gp.beginPath(); gp.arc(cx, cy - 66, 7, 0, Math.PI * 2); gp.fill();
      }
      gp.fillStyle = '#ffffff';
      gp.textAlign = 'center';
      gp.font = `700 ${a.nombre.length > 6 ? 30 : 36}px system-ui, sans-serif`;
      gp.fillText(a.nombre, cx, y + 232);
      gp.font = '500 20px system-ui, sans-serif';
      gp.fillStyle = 'rgba(255,255,255,0.8)';
      gp.fillText(a.detalle, cx, y + 266);
      gp.textAlign = 'left';
      gp.globalAlpha = 1;
    });
    texPantalla.needsUpdate = true;
  }

  // Gorro navideño (aparece en modo Santa-CUN)
  const gorro = new THREE.Group();
  const rojo = new THREE.MeshStandardMaterial({ color: '#d0202b', roughness: 0.7 });
  const peluche = new THREE.MeshStandardMaterial({ color: '#fffdf7', roughness: 1 });
  const ALTO_GORRO = 0.27;
  const cono = new THREE.Mesh(new THREE.ConeGeometry(0.13, ALTO_GORRO, 40, 12, true), rojo);
  cono.position.y = ALTO_GORRO / 2;
  // la punta se dobla hacia un lado, como un gorro de tela
  const pos = cono.geometry.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const k = Math.max(0, (pos.getY(i) + ALTO_GORRO / 2) / ALTO_GORRO);
    pos.setX(i, pos.getX(i) + k * k * 0.15);
    pos.setY(i, pos.getY(i) - k * k * 0.09);
  }
  cono.geometry.computeVertexNormals();
  gorro.add(cono);
  const ribete = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.032, 16, 48), peluche);
  ribete.rotation.x = Math.PI / 2;
  ribete.position.y = 0.012;
  gorro.add(ribete);
  const pompon = new THREE.Mesh(new THREE.SphereGeometry(0.036, 20, 14), peluche);
  pompon.position.set(0.15, ALTO_GORRO - 0.09 + 0.01, 0);
  gorro.add(pompon);
  // el ribete queda apoyado sobre la esfera
  gorro.position.set(0.02, Math.sqrt(R * R - 0.13 * 0.13) - 0.005, 0);
  gorro.rotation.set(-0.08, 0, -0.18);
  gorro.scale.setScalar(0.001);
  cuerpo.add(gorro);

  let activo = -1;
  let ultimoParpadeo = 1;
  const colorLuz = new THREE.Color();
  const colorObjetivo = new THREE.Color();

  function update(t) {
    // Cambia de agente cada 3.5 s
    const nuevo = Math.floor(t / 3.5) % AGENTES.length;
    const parpadeo = (t % 3.1) < 0.14 ? 0.15 : 1;
    if (nuevo !== activo || parpadeo !== ultimoParpadeo) {
      activo = nuevo;
      ultimoParpadeo = parpadeo;
      dibujarPantalla(activo, parpadeo);
    }
    // El anillo de luz toma el color del agente
    colorObjetivo.set(AGENTES[activo].luz);
    colorLuz.copy(aroLuz.material.color).lerp(colorObjetivo, 0.08);
    aroLuz.material.color.copy(colorLuz);
    resplandor.material.color.copy(colorLuz).lerp(new THREE.Color('#ffffff'), 0.6);
    resplandor.material.opacity = 0.18 + Math.sin(t * 2.4) * 0.08;
    // Gorro solo en modo navidad
    const s = gorro.scale.x + ((activo === 2 ? 1 : 0.001) - gorro.scale.x) * 0.12;
    gorro.scale.setScalar(s);
    // Leve «respiración» del cuerpo
    cuerpo.rotation.z = Math.sin(t * 0.9) * 0.02;
    cuerpo.position.y = CENTRO + Math.sin(t * 1.8) * 0.003;
  }
  dibujarPantalla(0);

  // Bang es más pequeño que Delivery: se muestra un poco más grande para que luzca en su plataforma
  const ESCALA = 1.3;
  g.scale.setScalar(ESCALA);
  return { grupo: g, update, caja: { medioAncho: 0.3 * ESCALA, alto: 0.66 * ESCALA } };
}
