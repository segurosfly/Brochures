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
