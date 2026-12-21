import QRCode from 'qrcode';
import './qr.css';

// El QR apunta a la raíz del sitio (donde está este qr.html), o a ?url=...
const parametros = new URLSearchParams(location.search);
const campo = document.getElementById('campo-url');
const lienzo = document.getElementById('qr');
const textoUrl = document.getElementById('url');
campo.value = parametros.get('url') || new URL('./', location.href).href;

async function dibujar() {
  const url = campo.value.trim();
  textoUrl.textContent = url.replace(/^https?:\/\//, '').replace(/\/$/, '');
  await QRCode.toCanvas(lienzo, url, {
    errorCorrectionLevel: 'H',
    margin: 1,
    width: 640,
    color: { dark: '#15223a', light: '#ffffff' },
  });
}

campo.addEventListener('input', dibujar);
document.getElementById('btn-imprimir').addEventListener('click', () => print());
document.getElementById('btn-descargar').addEventListener('click', () => {
  const a = document.createElement('a');
  a.href = lienzo.toDataURL('image/png');
  a.download = 'qr-espacio-de-experiencias.png';
  a.click();
});
dibujar();
