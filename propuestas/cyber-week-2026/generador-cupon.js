/* Generador de cupón ADICIONAL (pase de abordar) — Cyber Week 2026.
 *
 * El asesor escribe el % adicional, la vigencia y (opcional) el cliente, el
 * asesor y el código; la página dibuja la pieza en un <canvas> y la descarga
 * en JPG (o la copia al portapapeles en PNG). Todo pasa en el navegador: no se
 * envía nada a ningún servidor.
 *
 * Reglas (docs/CENTRAL-MATERIALES-HSM.md):
 * - Es un descuento ADICIONAL al de la web, aplicado SOBRE ese precio.
 * - El % tiene que existir como cupón en el CMS antes de enviarlo.
 * - Lo principal primero: «Asistencia médica 24/7» va de primer beneficio.
 *
 * Recibe las imágenes (logo y aliados en blanco) en window.CUPON_ASSETS.
 */
(function () {
  const paletas = {
    cielo: { acento: '#9DD9FF', talon: '#D8F2FF', brillo: 'rgba(106,156,217,.30)' },
    atardecer: { acento: '#F8B133', talon: '#FFE1A8', brillo: 'rgba(248,177,51,.22)' }
  }
  let inicioImportado = ''
  const $ = (id) => document.getElementById(id)
  const A = window.CUPON_ASSETS || { logo: null, aliados: [] }
  const imgs = {}
  const cargar = (src) => new Promise((ok) => { if (!src) return ok(null); const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src })

  const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']
  const DIAS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb']
  function hora12(d) {
    let h = d.getHours(); const m = d.getMinutes(); const pm = h >= 12
    h = h % 12 || 12
    return `${h}:${String(m).padStart(2, '0')} ${pm ? 'p. m.' : 'a. m.'}`
  }
  function diaBogota() {
    return new Intl.DateTimeFormat('en-CA', {timeZone: 'America/Bogota', year:'numeric', month:'2-digit', day:'2-digit'}).format(new Date())
  }
  function esHoy(d) { return $('cu-vence').value.slice(0,10) === diaBogota() }
  function fechaAbreviada(d) { return d.getDate() + ' ' + MESES[d.getMonth()].toUpperCase() }
  function fechaCorta(d) { return esHoy(d) ? 'Hoy' : `${DIAS[d.getDay()]} ${d.getDate()} ${MESES[d.getMonth()]}` }

  function datos() {
    const pct = Number($('cu-pct').value)
    const vence = $('cu-vence').value ? new Date($('cu-vence').value) : new Date()
    let seg = $('cu-seg').value
    if (seg === '__otro') seg = ($('cu-seg-otro').value || '').trim()
    return {
      pct, vence, seg: seg.toUpperCase(),
      cliente: ($('cu-cliente').value || '').trim(),
      asesor: ($('cu-asesor').value || '').trim(),
      codigo: ($('cu-codigo').value || '').trim(),
      paleta: paletas[$('cu-paleta').value],
      formato: $('cu-formato').value,
    }
  }

  function mensajeCupon(d) {
    const saludo = d.cliente ? `Hola, ${d.cliente}.` : 'Hola.'
    const fecha = d.vence.toLocaleDateString('es-CO', { day: 'numeric', month: 'long' })
    const codigo = d.codigo ? ` Tu código es ${d.codigo}.` : ''
    const firma = d.asesor ? `\n\n${d.asesor} · SegurosFly` : ''
    return `${saludo} Tienes un ${d.pct} % adicional sobre el precio de Cyber Week de tu asistencia de viaje.${codigo} Puedes usarlo hasta el ${fecha} a las ${hora12(d.vence)} (hora de Bogotá). ¿Te ayudo a aplicarlo a tu cotización?${firma}`
  }

  /* Ajusta el tamaño de letra hasta que el texto quepa en `max` px. */
  function fit(ctx, txt, peso, tam, max, estilo = '') {
    let s = tam
    do { ctx.font = `${estilo} ${peso} ${s}px "Exo 2"`.trim(); s -= 1 } while (ctx.measureText(txt).width > max && s > 8)
    return s + 1
  }
  function texto(ctx, txt, x, y, { peso = 800, tam = 20, color = '#fff', alin = 'left', max = 2000, esp = 0, estilo = '' } = {}) {
    fit(ctx, txt, peso, tam, max, estilo)
    ctx.fillStyle = color; ctx.textAlign = alin; ctx.textBaseline = 'alphabetic'
    if (esp && 'letterSpacing' in ctx) ctx.letterSpacing = `${esp}px`
    ctx.fillText(txt, x, y)
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px'
  }
  function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r) }

  /* Pieza base 1600×837 (plantilla de mensaje / adjunto). */
  function dibujarHSM(cv, d) {
    const {acento, talon: colorTalon} = d.paleta
    const W = 1600, H = 837
    cv.width = W; cv.height = H
    const ctx = cv.getContext('2d')
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H)
    const r = ctx.createRadialGradient(W / 2, H, 30, W / 2, H, W * 0.62)
    r.addColorStop(0, 'rgba(106,156,217,.45)'); r.addColorStop(0.38, 'rgba(18,53,80,.8)'); r.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = r; ctx.fillRect(0, 0, W, H)
    if (imgs.fondo) {
      const escala = Math.max(W / imgs.fondo.width, H / imgs.fondo.height)
      ctx.drawImage(imgs.fondo, (W-imgs.fondo.width*escala)/2, (H-imgs.fondo.height*escala)/2, imgs.fondo.width*escala, imgs.fondo.height*escala)
      ctx.fillStyle = 'rgba(8,29,46,.72)'; ctx.fillRect(0,0,W,H)
    }

    if (imgs.logo) { const h = 150; ctx.drawImage(imgs.logo, 40, 44, imgs.logo.width * h / imgs.logo.height, h) }
    texto(ctx, d.seg || 'CUPÓN ADICIONAL', 900, 92, { peso: 800, tam: 22, color: acento, alin: 'center', max: 760, esp: 5 })
    texto(ctx, 'CYBER', 890, 174, { peso: 900, tam: 76, color: '#fff', alin: 'right', estilo: 'italic' })
    texto(ctx, 'WEEK', 912, 174, { peso: 900, tam: 76, color: acento, alin: 'left', estilo: 'italic' })

    const fecha = fechaCorta(d.vence), hora = hora12(d.vence)
    // pase
    ctx.save(); ctx.translate(215, 228); ctx.rotate(-2.2 * Math.PI / 180)
    ctx.shadowColor = 'rgba(0,0,0,.75)'; ctx.shadowBlur = 40; ctx.shadowOffsetY = 18
    ctx.fillStyle = '#123550'; rr(ctx, 0, 0, 1040, 440, 26); ctx.fill(); ctx.shadowColor = 'transparent'
    ctx.strokeStyle = '#2a2a30'; ctx.lineWidth = 2; ctx.stroke()
    ctx.fillStyle = '#0B263C'; ctx.beginPath(); ctx.moveTo(26, 0); ctx.lineTo(780, 0); ctx.lineTo(780, 70); ctx.lineTo(0, 70); ctx.lineTo(0, 26); ctx.arcTo(0, 0, 26, 0, 26); ctx.fill()
    texto(ctx, 'PASE DE ABORDAR', 40, 47, { peso: 900, tam: 25, esp: 6 })
    texto(ctx, 'CUPÓN ADICIONAL · CYBER WEEK', 740, 47, { peso: 900, tam: 17, color: acento, alin: 'right', esp: 3, max: 400 })
    texto(ctx, inicioImportado ? 'DESDE' : 'PROMOCIÓN', 40, 118, { peso: 800, tam: 15, color: '#9aa3ad', esp: 2.4 })
    texto(ctx, inicioImportado ? fechaAbreviada(new Date(inicioImportado + 'T12:00')) : 'Cyber Week', 40, 178, { peso: 900, tam: 40, max: 185 })
    ctx.setLineDash([7, 7]); ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(200, 158); ctx.lineTo(500, 158); ctx.stroke(); ctx.setLineDash([])
    ctx.fillStyle = acento; ctx.beginPath(); ctx.ellipse(350, 158, 18, 4, 0, 0, 7); ctx.fill(); ctx.beginPath(); ctx.moveTo(345, 156); ctx.lineTo(337, 146); ctx.lineTo(342, 146); ctx.lineTo(354, 156); ctx.fill(); ctx.beginPath(); ctx.moveTo(345, 160); ctx.lineTo(338, 170); ctx.lineTo(343, 170); ctx.lineTo(354, 160); ctx.fill()
    texto(ctx, 'HASTA', 740, 118, { peso: 800, tam: 15, color: '#9aa3ad', alin: 'right', esp: 2.4 })
    texto(ctx, fechaAbreviada(d.vence), 740, 167, { peso: 900, tam: 48, alin: 'right', max: 240 })
    texto(ctx, hora + ' · Bogotá', 740, 196, { peso: 700, tam: 20, alin: 'right', max: 240 })
    texto(ctx, 'PARA', 40, 236, { peso: 800, tam: 15, color: '#9aa3ad', esp: 2.4 })
    texto(ctx, d.cliente || 'Ti, viajero', 40, 274, { peso: 800, tam: 32, max: 330 })
    texto(ctx, 'CIERRE DE PUERTA', 40, 324, { peso: 800, tam: 15, color: '#9aa3ad', esp: 2.4 })
    texto(ctx, `${fecha} · ${hora}`, 40, 362, { peso: 900, tam: 32, color: acento, max: 330 })
    texto(ctx, 'EXTRA', 740, 232, { peso: 900, tam: 20, alin: 'right', esp: 5 })
    texto(ctx, `${d.pct}%`, 752, 360, { peso: 900, tam: 150, color: acento, alin: 'right', max: 400 })
    texto(ctx, 'DE DESCUENTO ADICIONAL', 740, 400, { peso: 900, tam: 18, alin: 'right', esp: 3, max: 400 })
    ctx.setLineDash([9, 9]); ctx.strokeStyle = '#000'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(782, 20); ctx.lineTo(782, 420); ctx.stroke(); ctx.setLineDash([])
    const tg = ctx.createLinearGradient(0, 0, 0, 440); tg.addColorStop(0, colorTalon); tg.addColorStop(1, acento)
    ctx.fillStyle = tg; ctx.beginPath(); ctx.moveTo(790, 0); ctx.lineTo(1014, 0); ctx.arcTo(1040, 0, 1040, 26, 26); ctx.lineTo(1040, 414); ctx.arcTo(1040, 440, 1014, 440, 26); ctx.lineTo(790, 440); ctx.fill()
    const talon = [['EMBARQUE', esHoy(d.vence) ? 'Solo por hoy' : `Hasta el ${d.vence.getDate()} ${MESES[d.vence.getMonth()]}`], ['PUERTA', d.asesor ? `Asesor: ${d.asesor}` : 'Tu asesor'], ['ASIENTO', 'Con respaldo']]
    talon.forEach(([l, v], i) => {
      texto(ctx, l, 818, 72 + i * 64, { peso: 800, tam: 14, color: 'rgba(10,10,10,.7)', esp: 2.4 })
      texto(ctx, v, 818, 100 + i * 64, { peso: 900, tam: 24, color: '#0a0a0a', max: 200 })
    })
    ctx.save(); ctx.translate(822, 250); ctx.rotate(-0.12)
    ctx.strokeStyle = '#0a0a0a'; ctx.lineWidth = 4; rr(ctx, 0, 0, 196, 52, 10); ctx.stroke()
    texto(ctx, d.codigo ? `CÓDIGO ${d.codigo}` : 'ÚLTIMO LLAMADO', 98, 35, { peso: 900, tam: 21, color: '#0a0a0a', alin: 'center', max: 176, esp: 2 })
    ctx.restore()
    ctx.fillStyle = '#0a0a0a'; for (let i = 0; i < 27; i++) ctx.fillRect(820 + i * 7.4, 338, i % 3 ? 2.2 : 4.4, 50)
    ctx.restore()

    // beneficios: lo principal primero
    const benef = ['✚  Asistencia médica 24/7', 'eSIM gratis*', 'Salas VIP*']
    let bx = 300
    benef.forEach((b) => { texto(ctx, b, bx, 647, { peso: 800, tam: 21 }); ctx.font = '800 21px "Exo 2"'; bx += ctx.measureText(b).width + 52 })


    // pie
    ctx.fillStyle = '#0B263C'; ctx.fillRect(0, H - 80, W, 80); ctx.fillStyle = acento; ctx.globalAlpha = 0.7; ctx.fillRect(0, H - 80, W, 2); ctx.globalAlpha = 1
    texto(ctx, 'Nuestros aliados', 40, H - 44, { peso: 700, tam: 17, color: '#c8ccd2' })
    texto(ctx, 'en cada detalle', 40, H - 22, { peso: 700, tam: 17, color: '#c8ccd2' })
    let ax = 330
    ;(imgs.aliados || []).forEach((im) => { if (!im) return; const h = 30, w = im.width * h / im.height; ctx.globalAlpha = 0.9; ctx.drawImage(im, ax, H - 56, w, h); ctx.globalAlpha = 1; ax += w + 46 })
    texto(ctx, 'segurosfly.com', W - 40, H - 46, { peso: 900, tam: 26, color: acento, alin: 'right' })
    texto(ctx, `Adicional al descuento de la web, sobre ese precio · *En planes seleccionados · Válido hasta ${fecha.toLowerCase()} ${hora}`, W - 40, H - 20, { peso: 600, tam: 14, color: '#c8ccd2', alin: 'right', max: 1000 })
  }

  /* Versión chat 1080×1080: la pieza base escalada sobre fondo negro, con título arriba. */
  function dibujarChat(cv, d) {
    const {acento, brillo} = d.paleta
    const base = document.createElement('canvas'); dibujarHSM(base, d)
    cv.width = 1080; cv.height = 1080
    const ctx = cv.getContext('2d')
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, 1080, 1080)
    const r = ctx.createRadialGradient(540, 1080, 30, 540, 1080, 760); r.addColorStop(0, 'rgba(106,156,217,.4)'); r.addColorStop(0.4, 'rgba(18,53,80,.75)'); r.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = r; ctx.fillRect(0, 0, 1080, 1080)
    const gl = ctx.createRadialGradient(540, 120, 10, 540, 120, 520); gl.addColorStop(0, brillo); gl.addColorStop(1, 'rgba(248,177,51,0)')
    ctx.fillStyle = gl; ctx.fillRect(0, 0, 1080, 300)
    texto(ctx, 'TIENES UN', 540, 150, { peso: 800, tam: 30, color: acento, alin: 'center', esp: 6 })
    texto(ctx, `${d.pct}% EXTRA`, 540, 240, { peso: 900, tam: 96, color: '#fff', alin: 'center', estilo: 'italic', max: 980 })
    ctx.drawImage(base, 0, 0, 1600, 837, 0, 290, 1080, 565)
    texto(ctx, 'Responde este chat para aplicarlo', 540, 950, { peso: 800, tam: 34, alin: 'center' })
    texto(ctx, 'Adicional al descuento Cyber Week de la web', 540, 1000, { peso: 600, tam: 24, color: '#c8ccd2', alin: 'center' })
  }

  function render() {
    const valido = $('cu-form').checkValidity()
    $('cu-jpg').disabled = $('cu-copiar').disabled = !valido
    $('cu-estado').textContent = valido ? '' : 'Completa el porcentaje y una vigencia dentro de Cyber Week para generar el pase.'
    const d = datos()
    $('cu-mensaje').value = valido ? mensajeCupon(d) : ''
    $('cu-copiar-mensaje').disabled = !valido
    if (!valido) d.pct = '—'
    const cv = $('cu-canvas')
    if (d.formato === 'chat') dibujarChat(cv, d); else dibujarHSM(cv, d)

  }

  function nombreArchivo() {
    const d = datos()
    const f = `${d.vence.getFullYear()}${String(d.vence.getMonth() + 1).padStart(2, '0')}${String(d.vence.getDate()).padStart(2, '0')}`
    const cli = d.cliente ? '-' + d.cliente.normalize('NFD').replace(/[^\w]+/g, '-').toLowerCase().replace(/-+$/,'') : ''
    return `cupon-cyber-${d.pct}pct-${f}${cli}-${d.formato === 'chat' ? '1080x1080' : '1600x837'}.jpg`
  }

  function importarCupon() {
    try {
      const c = JSON.parse($('cu-importar').value)
      const diaValido = valor => {
        if (typeof valor !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(valor)) return false
        const fecha = new Date(valor + 'T00:00:00Z')
        return Number.isFinite(fecha.getTime()) && fecha.toISOString().slice(0, 10) === valor
      }
      if (c?.tipo !== 'segurosfly-cupon-v1' || typeof c.codigo !== 'string' || !c.codigo.trim() || c.codigo.length > 50 ||
          !Number.isFinite(c.porcentaje) || c.porcentaje < 0.01 || c.porcentaje > 100 ||
          !diaValido(c.desde) || !diaValido(c.hasta)) {
        throw new Error('Copia de nuevo el cupón desde el CMS.')
      }
      const desde = [c.desde, '2026-11-30'].sort().pop()
      const fin = [c.hasta, '2026-12-07'].sort()[0]
      if (fin < desde || fin < diaBogota()) throw new Error('El cupón está vencido o su vigencia queda fuera de Cyber Week.')
      inicioImportado = desde
      $('cu-pct').min = '0.01'
      $('cu-pct').max = '100'
      $('cu-pct').value = c.porcentaje
      $('cu-codigo').value = c.codigo
      $('cu-pct').readOnly = $('cu-codigo').readOnly = true
      $('cu-vence').min = desde + 'T00:00'
      $('cu-vence').value = $('cu-vence').max = fin + 'T23:59'
      $('cu-cliente').value = ''
      $('cu-origen').textContent = 'Cupón importado. Confirma que aplica al plan, cotizador y destino del viajero.'
      $('cu-error').textContent = ''
      $('cu-importar').value = ''
      render()
      $('cu-cliente').focus()
    } catch (err) {
      $('cu-error').textContent = err instanceof SyntaxError ? 'Pega los datos de «Copiar para el pase».' : err.message
    }
  }

  async function iniciar() {
    await Promise.all([document.fonts.load('900 40px "Exo 2"'), document.fonts.load('italic 900 40px "Exo 2"'), document.fonts.load('800 20px "Exo 2"')])
    imgs.fondo = await cargar(A.fondo)
    imgs.logo = await cargar(A.logo)
    imgs.aliados = await Promise.all((A.aliados || []).map(cargar))
    const fecha = diaBogota() + 'T20:00'
    const hasta = $('cu-vence')
    hasta.value = fecha < hasta.min ? hasta.min.slice(0, 10) + 'T20:00' : fecha > hasta.max ? hasta.max : fecha
    $('cu-cargar').addEventListener('click', importarCupon)
    $('cu-seg').addEventListener('change', () => { $('cu-seg-otro').style.display = $('cu-seg').value === '__otro' ? 'block' : 'none'; render() })
    document.querySelectorAll('#cu-form input, #cu-form select').forEach((el) => el.addEventListener('input', render))
    $('cu-jpg').onclick = async () => {
      await render()
      $('cu-canvas').toBlob((b) => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = nombreArchivo(); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000) }, 'image/jpeg', 0.92)
    }
    $('cu-copiar').onclick = async () => {
      await render()
      $('cu-canvas').toBlob(async (b) => {
        try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': b })]); $('cu-copiar').textContent = '¡Copiada!' } catch { $('cu-copiar').textContent = 'Usa «Descargar JPG»' }
        setTimeout(() => ($('cu-copiar').textContent = 'Copiar imagen'), 1800)
      }, 'image/png')
    }
    render()
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar()
})()
