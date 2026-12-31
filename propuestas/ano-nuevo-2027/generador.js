const selectorTema = document.querySelector('#ir-tema');
selectorTema.addEventListener('change', () => {
  document.getElementById(selectorTema.value)?.scrollIntoView();
});
function avisar(boton, texto) {
  const original = boton.textContent;
  boton.textContent = texto;
  setTimeout(() => { boton.textContent = original; }, 1800);
}
document.querySelectorAll('[data-texto]').forEach(boton => {
  boton.onclick = async () => {
    const mensaje = boton.closest('.msg').querySelector('textarea');
    try {
      await navigator.clipboard.writeText(mensaje.value);
      avisar(boton, 'Texto copiado');
    } catch {
      mensaje.select();
      avisar(boton, 'Texto seleccionado');
    }
  };
});
async function imagenPNG(ruta) {
  const img = new Image();
  img.src = ruta;
  await img.decode();
  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  canvas.getContext('2d').drawImage(img, 0, 0);
  return new Promise((resolve, reject) => {
    canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('Imagen vacía')), 'image/png');
  });
}
document.querySelectorAll('[data-imagen]').forEach(boton => {
  boton.onclick = async () => {
    try {
      await navigator.clipboard.write([new ClipboardItem({'image/png': imagenPNG(boton.dataset.imagen)})]);
      avisar(boton, 'Imagen copiada');
    } catch {
      avisar(boton, 'Usa Descargar');
    }
  };
});

// Dos diseños con los mismos archivos: «Ventanilla de avión» en piezas/ y «2027 de vidrio» en piezas/vidrio/.
const selectorDiseno = document.querySelector('#diseno');
function ponerImagen(caja, archivo) {
  const vidrio = selectorDiseno.value === 'vidrio';
  const ruta = (vidrio ? 'piezas/vidrio/' : 'piezas/') + archivo;
  caja.querySelector('img').src = ruta;
  caja.querySelector('a').href = caja.querySelector('a.btn').href = ruta;
  caja.querySelector('a.btn').download = 'ano-nuevo-' + archivo.replace('destino-', '').replace('.jpg', vidrio ? '-vidrio.jpg' : '.jpg');
  caja.querySelector('[data-imagen]').dataset.imagen = ruta;
}
selectorDiseno.addEventListener('change', () => {
  document.querySelectorAll('#kit .fmt').forEach(caja => {
    ponerImagen(caja, caja.querySelector('[data-imagen]').dataset.imagen.split('/').pop());
  });
});

// Imagen por destino: una tarjeta con las tres piezas; al elegir otro país cambian las imágenes, las descargas y el mensaje.
const selectorDestino = document.querySelector('#destino');
function mostrarDestino() {
  const id = selectorDestino.value;
  const nombre = selectorDestino.selectedOptions[0].textContent;
  const tarjeta = document.querySelector('#tema-destino');
  for (const formato of ['hsm', 'chat', 'estado']) {
    const caja = tarjeta.querySelector('.fmt-' + formato);
    ponerImagen(caja, `destino-${id}-${formato}.jpg`);
    caja.querySelector('img').alt = `${nombre} · ${caja.querySelector('.kb b').textContent}`;
  }
  tarjeta.querySelector('textarea').value = `¿Ya tienes fechas para tu viaje ${window.DESTINOS[id]}? En nuestra Promo Año Nuevo tienes 65 % de descuento en tu asistencia de viaje. Dime cuándo viajas y cuántas personas van, y te ayudo a comparar planes.`;
}
selectorDestino.addEventListener('change', mostrarDestino);
mostrarDestino();
