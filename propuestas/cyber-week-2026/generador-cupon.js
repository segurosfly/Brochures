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

  /* Pieza base 1600×837 (plantilla de mensaje / adjunto).
   * 03/12/2026 (Wilker): en el celular la imagen se ve a ~330 px de ancho (≈ 1/5 del tamaño real) y los detalles
   * pequeños no se leían. Solo queda lo esencial, en letra grande: para quién, el % EXTRA, sobre qué se suma,
   * hasta cuándo y (si hay) el código o el nombre. Fuera: aliados, letra legal, beneficios secundarios, código de
   * barras y campos decorativos del talón. Regla: nada por debajo de 30 px (≈ 6 px en el celular) y lo que hay que
   * leer, de 44 px para arriba. «Asistencia médica 24/7» sigue como único beneficio (lo principal primero). */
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
      ctx.fillStyle = 'rgba(8,29,46,.78)'; ctx.fillRect(0,0,W,H)
    }

    // Arriba: logo a la izquierda y CYBER WEEK a la derecha.
    if (imgs.logo) { const h = 210; ctx.drawImage(imgs.logo, 20, -16, imgs.logo.width * h / imgs.logo.height, h) }
    texto(ctx, 'WEEK', W - 52, 122, { peso: 900, tam: 84, color: acento, alin: 'right', estilo: 'italic' })
    ctx.font = 'italic 900 84px "Exo 2"'
    const anchoWeek = ctx.measureText('WEEK').width
    texto(ctx, 'CYBER', W - 52 - anchoWeek - 22, 122, { peso: 900, tam: 84, color: '#fff', alin: 'right', estilo: 'italic' })

    // Pase: parte principal (izquierda) + talón (derecha).
    const X = 48, Y = 178, PW = 1504, PH = 560, CORTE = 1010
    ctx.save()
    ctx.shadowColor = 'rgba(0,0,0,.7)'; ctx.shadowBlur = 40; ctx.shadowOffsetY = 16
    ctx.fillStyle = '#123550'; rr(ctx, X, Y, PW, PH, 34); ctx.fill()
    ctx.restore()
    const tg = ctx.createLinearGradient(0, Y, 0, Y + PH); tg.addColorStop(0, colorTalon); tg.addColorStop(1, acento)
    ctx.fillStyle = tg; ctx.beginPath(); ctx.moveTo(X + CORTE, Y); ctx.lineTo(X + PW - 34, Y); ctx.arcTo(X + PW, Y, X + PW, Y + 34, 34)
    ctx.lineTo(X + PW, Y + PH - 34); ctx.arcTo(X + PW, Y + PH, X + PW - 34, Y + PH, 34); ctx.lineTo(X + CORTE, Y + PH); ctx.fill()
    ctx.setLineDash([16, 14]); ctx.strokeStyle = '#000'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(X + CORTE, Y + 24); ctx.lineTo(X + CORTE, Y + PH - 24); ctx.stroke(); ctx.setLineDash([])

    // Principal: para quién · % EXTRA · sobre qué se suma.
    const MX = X + 64
    texto(ctx, d.seg || 'CUPÓN ADICIONAL', MX, Y + 92, { peso: 900, tam: 46, color: acento, max: CORTE - 128, esp: 4 })
    const pct = `${d.pct}%`
    const tamPct = fit(ctx, pct, 900, 290, 600)
    ctx.font = `900 ${tamPct}px "Exo 2"`
    const anchoPct = ctx.measureText(pct).width
    texto(ctx, pct, MX - 8, Y + 380, { peso: 900, tam: tamPct, color: acento })
    const ex = MX + anchoPct + 28, libre = X + CORTE - 48 - ex
    texto(ctx, 'EXTRA', ex, Y + 268, { peso: 900, tam: 104, max: libre, estilo: 'italic' })
    texto(ctx, 'de descuento', ex, Y + 336, { peso: 800, tam: 50, max: libre })
    const sobre = d.cliente ? `${d.cliente}, sumado al 70% OFF` : 'Sumado al 70% OFF de la web'
    texto(ctx, sobre, MX, Y + 478, { peso: 800, tam: 50, max: CORTE - 128 })

    // Talón: hasta cuándo + código (o nombre, o «último llamado»).
    const TX = X + CORTE + 48, TW = PW - CORTE - 96, oscuro = '#0a1a28'
    texto(ctx, 'VÁLIDO HASTA', TX, Y + 86, { peso: 900, tam: 36, color: 'rgba(10,26,40,.75)', esp: 3, max: TW })
    texto(ctx, fechaCorta(d.vence), TX, Y + 190, { peso: 900, tam: 92, color: oscuro, max: TW })
    texto(ctx, hora12(d.vence), TX, Y + 262, { peso: 900, tam: 60, color: oscuro, max: TW })
    texto(ctx, 'hora de Bogotá', TX, Y + 306, { peso: 800, tam: 32, color: 'rgba(10,26,40,.75)', max: TW })
    ctx.setLineDash([10, 10]); ctx.strokeStyle = 'rgba(10,26,40,.45)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(TX, Y + 350); ctx.lineTo(TX + TW, Y + 350); ctx.stroke(); ctx.setLineDash([])
    if (d.codigo) {
      texto(ctx, 'TU CÓDIGO', TX, Y + 410, { peso: 900, tam: 34, color: 'rgba(10,26,40,.75)', esp: 3, max: TW })
      texto(ctx, d.codigo, TX, Y + 486, { peso: 900, tam: 64, color: oscuro, max: TW })
    } else {
      ctx.save(); ctx.translate(TX + TW / 2, Y + 448); ctx.rotate(-0.08)
      ctx.strokeStyle = oscuro; ctx.lineWidth = 6; rr(ctx, -TW / 2, -52, TW, 104, 16); ctx.stroke()
      texto(ctx, 'ÚLTIMO LLAMADO', 0, 18, { peso: 900, tam: 46, color: oscuro, alin: 'center', max: TW - 40, esp: 2 })
      ctx.restore()
    }

    // Pie: el beneficio principal y la web.
    texto(ctx, '✚  Asistencia médica 24/7', 56, H - 34, { peso: 800, tam: 40, max: 760 })
    texto(ctx, 'segurosfly.com', W - 56, H - 34, { peso: 900, tam: 44, color: acento, alin: 'right' })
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
