/* Generador de cupón ADICIONAL (pase de abordar) — Promo Año Nuevo 2027.
 *
 * El asesor escribe el % adicional, la vigencia y (opcional) el cliente, el
 * asesor y el código; la página dibuja la pieza en un <canvas> y la descarga
 * en JPG (o la copia al portapapeles en PNG). Todo pasa en el navegador: no se
 * envía nada a ningún servidor.
 *
 * Reglas (docs/CENTRAL-MATERIALES-HSM.md):
 * - Es un descuento ADICIONAL al de la web, aplicado SOBRE ese precio.
 * - El % tiene que existir como cupón en el CMS antes de enviarlo.
 * - Lo principal primero: «Asistencia médica internacional 24/7» va de primer beneficio.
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
      diseno: $('cu-diseno') ? $('cu-diseno').value : 'pase',
      desc: ($('cu-desc') ? $('cu-desc').value : '').trim(),
      horas: $('cu-vig').value === 'horas' ? Number($('cu-horas').value) : 0,
      foto: $('cu-foto').value,
      frase: ($('cu-frase').value || '').trim(),
    }
  }

  function enHoras(n) { return `${n} hora${n === 1 ? '' : 's'}` }

  function mensajeCupon(d) {
    const saludo = d.cliente ? `Hola, ${d.cliente}.` : 'Hola.'
    const fecha = d.vence.toLocaleDateString('es-CO', { day: 'numeric', month: 'long' })
    const codigo = d.codigo ? ` Tu código es ${d.codigo}.` : ''
    const firma = d.asesor ? `\n\n${d.asesor} · SegurosFly` : ''
    return `${saludo} Tienes un ${d.pct} % adicional sobre el precio de la Promo Año Nuevo de tu asistencia de viaje.${codigo} ${d.horas ? `Vale por ${enHoras(d.horas)} desde que respondas este mensaje.` : `Puedes usarlo hasta el ${fecha} a las ${hora12(d.vence)} (hora de Bogotá).`} ¿Te ayudo a aplicarlo a tu cotización?${firma}`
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
   * leer, de 44 px para arriba. «Asistencia médica internacional 24/7» sigue como único beneficio (lo principal primero). */
  function dibujarHSM(cv, d) {
    const {acento, talon: colorTalon} = d.paleta
    const W = 1600, H = 837
    cv.width = W; cv.height = H
    const ctx = cv.getContext('2d')
    // Año Nuevo 2027: azul liso, el mismo de las piezas del kit (sin foto ni degradados detrás del pase).
    ctx.fillStyle = '#0b1f31'; ctx.fillRect(0, 0, W, H)

    // Arriba: logo a la izquierda y AÑO NUEVO a la derecha.
    if (imgs.logo) { const h = 210; ctx.drawImage(imgs.logo, 20, -16, imgs.logo.width * h / imgs.logo.height, h) }
    texto(ctx, 'NUEVO', W - 52, 122, { peso: 900, tam: 84, color: acento, alin: 'right' })
    ctx.font = '900 84px "Exo 2"'
    const anchoWeek = ctx.measureText('NUEVO').width
    texto(ctx, 'AÑO', W - 52 - anchoWeek - 22, 122, { peso: 900, tam: 84, color: '#fff', alin: 'right' })

    // Pase: parte principal (izquierda) + talón (derecha).
    const X = 48, Y = 178, PW = 1504, PH = 560, CORTE = 1010
    ctx.save()
    ctx.shadowColor = 'rgba(0,0,0,.7)'; ctx.shadowBlur = 40; ctx.shadowOffsetY = 16
    ctx.fillStyle = '#123550'; rr(ctx, X, Y, PW, PH, 34); ctx.fill()
    ctx.restore()
    const tg = acento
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
    const sobre = d.cliente ? `${d.cliente}, sumado al 65% OFF` : 'Sumado al 65% OFF de la web'
    texto(ctx, sobre, MX, Y + 478, { peso: 800, tam: 50, max: CORTE - 128 })

    // Talón: hasta cuándo + código (o nombre, o «último llamado»).
    const TX = X + CORTE + 48, TW = PW - CORTE - 96, oscuro = '#0a1a28'
    texto(ctx, d.horas ? 'VÁLIDO POR' : 'VÁLIDO HASTA', TX, Y + 86, { peso: 900, tam: 36, color: 'rgba(10,26,40,.75)', esp: 3, max: TW })
    texto(ctx, d.horas ? enHoras(d.horas) : fechaCorta(d.vence), TX, Y + 190, { peso: 900, tam: 92, color: oscuro, max: TW })
    if (d.horas) {
      texto(ctx, 'desde que respondas', TX, Y + 262, { peso: 900, tam: 44, color: oscuro, max: TW })
    } else {
      texto(ctx, hora12(d.vence), TX, Y + 262, { peso: 900, tam: 60, color: oscuro, max: TW })
      texto(ctx, 'hora de Bogotá', TX, Y + 306, { peso: 800, tam: 32, color: 'rgba(10,26,40,.75)', max: TW })
    }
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
    texto(ctx, '✚  Asistencia médica internacional 24/7', 56, H - 34, { peso: 800, tam: 40, max: 760 })
    texto(ctx, 'segurosfly.com', W - 56, H - 34, { peso: 900, tam: 44, color: acento, alin: 'right' })
  }

  /* Fondo común (foto de la campaña oscurecida) + logo y AÑO NUEVO arriba. */
  function fondoYCabecera(ctx, W, H, acento, conCyber = true) {
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H)
    const r = ctx.createRadialGradient(W / 2, H, 30, W / 2, H, W * 0.62)
    r.addColorStop(0, 'rgba(106,156,217,.45)'); r.addColorStop(0.38, 'rgba(18,53,80,.8)'); r.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = r; ctx.fillRect(0, 0, W, H)
    if (imgs.fondo) {
      const escala = Math.max(W / imgs.fondo.width, H / imgs.fondo.height)
      ctx.drawImage(imgs.fondo, (W-imgs.fondo.width*escala)/2, (H-imgs.fondo.height*escala)/2, imgs.fondo.width*escala, imgs.fondo.height*escala)
      ctx.fillStyle = 'rgba(8,29,46,.80)'; ctx.fillRect(0,0,W,H)
    }
    if (imgs.logo) { const h = 210; ctx.drawImage(imgs.logo, 20, -16, imgs.logo.width * h / imgs.logo.height, h) }
    if (conCyber) {
      texto(ctx, 'NUEVO', W - 52, 122, { peso: 900, tam: 84, color: acento, alin: 'right' })
      ctx.font = '900 84px "Exo 2"'
      const a = ctx.measureText('NUEVO').width
      texto(ctx, 'AÑO', W - 52 - a - 22, 122, { peso: 900, tam: 84, color: '#fff', alin: 'right' })
    }
  }
  function pie(ctx, W, H, acento) {
    texto(ctx, '✚  Asistencia médica internacional 24/7', 56, H - 34, { peso: 800, tam: 40, max: 760 })
    texto(ctx, 'segurosfly.com', W - 56, H - 34, { peso: 900, tam: 44, color: acento, alin: 'right' })
  }

  /* Variante 2 «65% + X% OFF» (04/12/2026, Wilker): la suma de descuentos, SIN fecha en la imagen (la vigencia va
   * en el mensaje). Debajo, una «Descripción» opcional que escribe el asesor (campo cu-desc; vacío = no sale).
   * Ojo: «65% + X%» puede leerse como la suma; el X % va sobre el precio con 65 % OFF y eso lo explica el mensaje. */
  function dibujarSuma(cv, d) {
    const {acento} = d.paleta
    const W = 1600, H = 837
    cv.width = W; cv.height = H
    const ctx = cv.getContext('2d')
    fondoYCabecera(ctx, W, H, acento)
    texto(ctx, d.seg || 'CUPÓN ADICIONAL', W / 2, 262, { peso: 900, tam: 52, color: acento, alin: 'center', esp: 5, max: 1300 })
    // 65% + X% OFF, centrado, cada parte con su color.
    const partes = [['65%', '#fff'], [' + ', acento], [`${d.pct}%`, acento], [' OFF', '#fff']]
    let tam = 250
    const ancho = (t) => { ctx.font = `italic 900 ${t}px "Exo 2"`; return partes.reduce((a, [p]) => a + ctx.measureText(p).width, 0) }
    while (ancho(tam) > 1480 && tam > 100) tam -= 4
    let x = (W - ancho(tam)) / 2
    partes.forEach(([p, c]) => {
      ctx.font = `italic 900 ${tam}px "Exo 2"`; ctx.fillStyle = c; ctx.textAlign = 'left'; ctx.fillText(p, x, 520)
      x += ctx.measureText(p).width
    })
    texto(ctx, 'en tu asistencia de viaje', W / 2, 600, { peso: 800, tam: 58, alin: 'center', max: 1300 })
    if (d.desc) texto(ctx, d.desc, W / 2, 664, { peso: 800, tam: 42, color: '#d6e0ea', alin: 'center', max: 1400 })
    const extra = [d.cliente ? `Para ${d.cliente}` : '', d.codigo ? `Código ${d.codigo}` : ''].filter(Boolean).join('  ·  ')
    if (extra) {
      ctx.font = '900 44px "Exo 2"'
      const w = Math.min(ctx.measureText(extra).width + 80, 1300)
      ctx.fillStyle = acento; rr(ctx, (W - w) / 2, 690, w, 64, 32); ctx.fill()
      texto(ctx, extra, W / 2, 737, { peso: 900, tam: 44, color: '#0a1a28', alin: 'center', max: w - 60 })
      texto(ctx, 'segurosfly.com', W - 56, H - 20, { peso: 900, tam: 36, color: acento, alin: 'right' })
    } else {
      pie(ctx, W, H, acento)
    }
  }

  /* Variante 3 «Etiqueta de equipaje» (04/12/2026): la etiqueta con el +X % y, a la derecha, para quién y hasta
   * cuándo. Misma regla de legibilidad: nada por debajo de 30 px. */
  function dibujarEtiqueta(cv, d) {
    const {acento, talon: colorTalon} = d.paleta
    const W = 1600, H = 837
    cv.width = W; cv.height = H
    const ctx = cv.getContext('2d')
    fondoYCabecera(ctx, W, H, acento, false)
    // Etiqueta inclinada con su ojal y cordón.
    ctx.save(); ctx.translate(150, 205); ctx.rotate(-4 * Math.PI / 180)
    const TW = 720, TH = 520
    ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(70, TH / 2); ctx.bezierCurveTo(-60, TH / 2 - 120, -110, 40, -150, -60); ctx.stroke()
    ctx.shadowColor = 'rgba(0,0,0,.7)'; ctx.shadowBlur = 40; ctx.shadowOffsetY = 16
    const g = acento
    ctx.fillStyle = g; ctx.beginPath()
    ctx.moveTo(130, 0); ctx.lineTo(TW - 30, 0); ctx.arcTo(TW, 0, TW, 30, 30); ctx.lineTo(TW, TH - 30); ctx.arcTo(TW, TH, TW - 30, TH, 30)
    ctx.lineTo(130, TH); ctx.lineTo(0, TH - 130); ctx.lineTo(0, 130); ctx.closePath(); ctx.fill()
    ctx.shadowColor = 'transparent'
    ctx.fillStyle = '#0a1a28'; ctx.beginPath(); ctx.arc(70, TH / 2, 26, 0, 7); ctx.fill()
    ctx.strokeStyle = 'rgba(10,26,40,.5)'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(70, TH / 2, 36, 0, 7); ctx.stroke()
    const oscuro = '#0a1a28', ix = 150
    texto(ctx, 'CUPÓN ADICIONAL', ix, 96, { peso: 900, tam: 40, color: 'rgba(10,26,40,.8)', esp: 3, max: TW - ix - 40 })
    texto(ctx, `+${d.pct}%`, ix - 6, 300, { peso: 900, tam: 230, color: oscuro, max: TW - ix - 40 })
    texto(ctx, 'EXTRA', ix, 380, { peso: 900, tam: 84, color: oscuro, estilo: 'italic', max: TW - ix - 40 })
    texto(ctx, 'sobre el 65% OFF', ix, 452, { peso: 800, tam: 50, color: oscuro, max: TW - ix - 40 })
    ctx.restore()
    // Derecha: AÑO NUEVO, para quién, hasta cuándo, código.
    const RX = 960, RW = W - RX - 56
    texto(ctx, 'AÑO', RX, 250, { peso: 900, tam: 110, max: RW })
    texto(ctx, 'NUEVO', RX, 360, { peso: 900, tam: 110, color: acento, max: RW })
    texto(ctx, d.cliente ? `Para ${d.cliente}` : (d.seg ? d.seg.charAt(0) + d.seg.slice(1).toLowerCase() : 'Solo para ti'), RX, 452, { peso: 900, tam: 54, max: RW })
    texto(ctx, `Hasta ${fechaCorta(d.vence).toLowerCase() === 'hoy' ? 'hoy' : fechaCorta(d.vence)} · ${hora12(d.vence)}`, RX, 526, { peso: 800, tam: 46, color: acento, max: RW })
    texto(ctx, 'hora de Bogotá', RX, 570, { peso: 700, tam: 32, color: '#c8d3de', max: RW })
    if (d.codigo) {
      ctx.strokeStyle = acento; ctx.lineWidth = 5; rr(ctx, RX, 608, RW, 92, 18); ctx.stroke()
      texto(ctx, `Código ${d.codigo}`, RX + RW / 2, 670, { peso: 900, tam: 48, alin: 'center', max: RW - 40 })
    }
    pie(ctx, W, H, acento)
  }

  /* «Extra + Plan Plus» (rediseño 30/12/2026, Wilker): el formato de las plantillas HSM con descuento extra. A la
   * izquierda, panel de color liso con el extra y cuánto dura; a la derecha, lo que incluye el Plus y la ventanilla con
   * la foto. Sin fundidos. El cupón de Uber va sin monto. */
  const PLUS = [
    ['Asistencia médica hasta USD 100.000', ''],
    ['Reembolso hasta USD 150', 'si tu vuelo se demora o se cancela'],
    ['Salas VIP por demora de +60 min', 'registrando tu vuelo 48 horas antes'],
    ['Cupón para tu Uber', ''],
  ]
  function ovalo(ctx, x, y, w, h) {
    const p = new Path2D(), r = { x: w * .46, y: h * .36 }
    p.roundRect(x, y, w, h, r)
    return p
  }
  function ventanilla(ctx, foto, x, y, w, h) {
    ctx.fillStyle = '#fff'; ctx.fill(ovalo(ctx, x, y, w, h))
    if (!foto) return
    const bx = w * .1, by = h * .075, iw = w - 2 * bx, ih = h - 2 * by
    const e = Math.max(iw / foto.width, ih / foto.height), fw = foto.width * e, fh = foto.height * e
    ctx.save(); ctx.clip(ovalo(ctx, x + bx, y + by, iw, ih))
    ctx.drawImage(foto, x + bx + (iw - fw) / 2, y + by + (ih - fh) / 2, fw, fh)
    ctx.restore()
  }
  function dibujarPlus(cv, d) {
    const { acento } = d.paleta
    const W = 1600, H = 837, AZUL = '#123550', X = 62, PANEL = 690, MAX = PANEL - 2 * X + 20
    cv.width = W; cv.height = H
    const ctx = cv.getContext('2d')
    ctx.fillStyle = AZUL; ctx.fillRect(0, 0, W, H)
    ctx.fillStyle = acento; ctx.fillRect(0, 0, PANEL, H)
    texto(ctx, 'PROMO AÑO NUEVO', X, 96, { peso: 900, tam: 42, color: AZUL, max: MAX })
    texto(ctx, `+${String(d.pct).replace('.', ',')}%`, X - 12, 358, { peso: 900, tam: 296, color: AZUL, max: MAX + 14 })
    texto(ctx, 'EXTRA', X, 466, { peso: 900, tam: 96, color: AZUL, max: MAX })
    texto(ctx, 'sobre tu 65% OFF', X, 560, { peso: 900, tam: 46, color: AZUL, max: MAX })
    texto(ctx, 'ya aplicado', X, 614, { peso: 900, tam: 46, color: AZUL, max: MAX })

    // Cuánto dura: franja oscura al pie del panel.
    ctx.fillStyle = '#0b1f31'; ctx.fillRect(0, H - 160, PANEL, 160)
    texto(ctx, d.horas ? `Válido por ${enHoras(d.horas)}` : `Válido hasta: ${fechaCorta(d.vence)}`, X, H - 86, { peso: 900, tam: 46, max: MAX })
    texto(ctx, d.horas ? 'desde que respondas' : `${hora12(d.vence)} · hora de Bogotá`, X, H - 38, { peso: 700, tam: 36, max: MAX })

    // Lo que incluye el Plus.
    const RX = 752, RW = W - RX - 50
    if (imgs.logo) { const h = 214; ctx.drawImage(imgs.logo, RX - 42, 14, imgs.logo.width * h / imgs.logo.height, h) }
    ventanilla(ctx, imgs.fotos[d.foto], W - 262, 52, 198, 270)
    texto(ctx, 'Plan Plus', RX, 284, { peso: 900, tam: 68, max: RW - 230 })
    texto(ctx, 'Recomendado para tu viaje', RX, 332, { peso: 700, tam: 36, color: acento, max: RW - 230 })
    let y = 426
    for (const [titulo, detalle] of PLUS) {
      ctx.fillStyle = acento; ctx.beginPath(); ctx.arc(RX + 20, y - 13, 20, 0, 7); ctx.fill()
      ctx.strokeStyle = AZUL; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.lineJoin = 'round'
      ctx.beginPath(); ctx.moveTo(RX + 11, y - 13); ctx.lineTo(RX + 18, y - 6); ctx.lineTo(RX + 30, y - 20); ctx.stroke()
      texto(ctx, titulo, RX + 62, y, { peso: 900, tam: 40, max: RW - 62 })
      if (detalle) texto(ctx, detalle, RX + 62, y + 42, { peso: 700, tam: 33, color: '#d3e0ee', max: RW - 62 })
      y += detalle ? 106 : 68
    }
    if (d.frase) texto(ctx, d.frase, RX, H - 38, { peso: 700, tam: 36, color: acento, max: RW })
  }

  /* «2027 de vidrio» (30/12/2026, Wilker): la foto con el 2027 ya viene dibujada en piezas/vidrio/<id>-hsm.jpg (vidrio.py);
   * aquí solo se rehace la franja de abajo con el % adicional, la frase y la duración. */
  const CORTE_VIDRIO = 607
  function baseVidrio(foto) {
    const id = (window.VIDRIO_FOTOS || {})[foto] || 'general'
    if (!(id in imgs.vidrio)) { imgs.vidrio[id] = null; cargar(`piezas/vidrio/${id}-hsm.jpg`).then((i) => { imgs.vidrio[id] = i; render() }) }
    return imgs.vidrio[id]
  }
  function enDosLineas(ctx, frase) {
    const p = frase.split(/\s+/); let mejor = [frase, ''], menor = Infinity
    ctx.font = '900 66px "Exo 2"'
    for (let i = 1; i < p.length; i++) {
      const l = [p.slice(0, i).join(' '), p.slice(i).join(' ')], ancho = Math.max(...l.map((t) => ctx.measureText(t).width))
      if (ancho < menor) { menor = ancho; mejor = l }
    }
    return mejor
  }
  function dibujarVidrio(cv, d) {
    const { acento } = d.paleta
    const W = 1600, H = 837, C = CORTE_VIDRIO, AZUL = '#123550'
    cv.width = W; cv.height = H
    const ctx = cv.getContext('2d')
    ctx.fillStyle = AZUL; ctx.fillRect(0, 0, W, H)
    const base = baseVidrio(d.foto)
    if (base) ctx.drawImage(base, 0, 0, W, C, 0, 0, W, C)
    ctx.fillStyle = acento; ctx.fillRect(W - 640, C, 640, H - C)
    const pct = `+${String(d.pct).replace('.', ',')}%`, tam = fit(ctx, pct, 900, 142, 372)
    ctx.font = `900 ${tam}px "Exo 2"`
    const ancho = ctx.measureText(pct).width
    texto(ctx, pct, W - 606, C + 132, { peso: 900, tam, color: AZUL })
    texto(ctx, 'EXTRA', W - 606 + ancho + 16, C + 132, { peso: 900, tam: 54, color: AZUL })
    texto(ctx, 'sobre tu 65% OFF ya aplicado', W - 602, C + 196, { peso: 600, tam: 38, color: AZUL, max: 560 })
    const lineas = enDosLineas(ctx, d.frase || 'Este año SÍ viajas con respaldo.')
    const t = Math.min(...lineas.filter(Boolean).map((l) => fit(ctx, l, 900, 66, 600)))
    lineas.forEach((l, i) => {
      let x = 56
      for (const parte of l.split(/(SÍ)/)) { texto(ctx, parte, x, C + 80 + i * t * 1.04, { peso: 900, tam: t, color: parte === 'SÍ' ? acento : '#fff' }); x += ctx.measureText(parte).width }
    })
    texto(ctx, d.horas ? `Válido por ${enHoras(d.horas)} desde que respondas` : `Válido hasta: ${fechaCorta(d.vence)}, ${hora12(d.vence)} (Bogotá)`, 58, C + 200, { peso: 600, tam: 36, max: 860 })
    if (imgs.logo) { // el archivo del logo trae aire alrededor: se toma solo el dibujo
      const [lx, ly, lw, lh] = [52, 121, 495, 220], alto = 84, w = lw * alto / lh
      ctx.drawImage(imgs.logo, lx, ly, lw, lh, W - 680 - w, C + 72 - alto / 2, w, alto)
    }
  }

  function dibujarBase(cv, d) {
    if (d.diseno === 'vidrio') return dibujarVidrio(cv, d)
    if (d.diseno === 'plus') return dibujarPlus(cv, d)
    if (d.diseno === 'suma') dibujarSuma(cv, d)
    else if (d.diseno === 'etiqueta') dibujarEtiqueta(cv, d)
    else dibujarHSM(cv, d)
  }

  /* Versión chat 1080×1080, armada para el cuadrado (07/12/2026, Wilker). Antes era la pieza horizontal encogida
   * dentro de un cuadro negro: a ~330 px en WhatsApp el nombre, el código y la fecha quedaban en 8–9 px y «% EXTRA»
   * salía dos veces. Ahora, sobre la foto a sangre: 1) el nombre abre la pieza, 2) «% EXTRA» enorme, 3) pase con
   * fecha límite y código a 2–3× de tamaño, 4) una sola acción en dorado, como TEXTO (no botón: la imagen no se
   * puede pulsar). La variante «suma» conserva la versión envuelta (va sin fecha en la imagen, decisión del 04/12). */
  function dibujarChat(cv, d) {
    if (d.diseno === 'suma') return dibujarChatEnvuelto(cv, d)
    const {acento, talon: colorTalon} = d.paleta
    const W = 1080, H = 1080, M = 60
    cv.width = W; cv.height = H
    const ctx = cv.getContext('2d')
    ctx.fillStyle = '#0b1f31'; ctx.fillRect(0, 0, W, H)

    // Cabecera: logo y AÑO NUEVO.
    if (imgs.logo) { const h = 230; ctx.drawImage(imgs.logo, 4, -26, imgs.logo.width * h / imgs.logo.height, h) }
    texto(ctx, 'NUEVO', W - M, 102, { peso: 900, tam: 56, color: acento, alin: 'right' })
    ctx.font = '900 56px "Exo 2"'
    texto(ctx, 'AÑO', W - M - ctx.measureText('NUEVO').width - 16, 102, { peso: 900, tam: 56, alin: 'right' })

    // Gancho personal + % EXTRA + sobre qué se suma.
    // Solo el primer nombre: más cercano y siempre cabe («María Fernanda Rodríguez» → «MARÍA»).
    const nombre = d.cliente.split(/\s+/)[0]
    const gancho = nombre ? `${nombre}, tienes un` : 'Tienes un'
    texto(ctx, gancho.toUpperCase(), M, 300, { peso: 900, tam: 46, color: acento, esp: 4, max: W - 2 * M - 120 })
    texto(ctx, `${d.pct}% EXTRA`, M - 8, 452, { peso: 900, tam: 196, estilo: 'italic', max: W - 2 * M + 10 })
    texto(ctx, 'sumado al 65% OFF de tu asistencia de viaje', M, 522, { peso: 800, tam: 40, color: '#e6edf3', max: W - 2 * M })

    // Pase: fecha límite (izquierda) y código o «último llamado» (talón dorado).
    const Y = 578, PH = 216, PW = W - 2 * M, CORTE = 500
    ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.55)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 10
    ctx.fillStyle = '#123550'; rr(ctx, M, Y, PW, PH, 26); ctx.fill(); ctx.restore()
    const tg = acento
    ctx.fillStyle = tg; rr(ctx, M + CORTE, Y, PW - CORTE, PH, [0, 26, 26, 0]); ctx.fill()
    ctx.setLineDash([10, 10]); ctx.strokeStyle = '#0a1a28'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(M + CORTE, Y + 14); ctx.lineTo(M + CORTE, Y + PH - 14); ctx.stroke(); ctx.setLineDash([])
    const IX = M + 40, IW = CORTE - 70
    texto(ctx, d.horas ? 'VÁLIDO POR' : 'VÁLIDO HASTA', IX, Y + 62, { peso: 900, tam: 30, color: acento, esp: 3, max: IW })
    texto(ctx, d.horas ? enHoras(d.horas) : fechaCorta(d.vence), IX, Y + 134, { peso: 900, tam: 66, max: IW })
    texto(ctx, d.horas ? 'desde que respondas' : `${hora12(d.vence)} · hora de Bogotá`, IX, Y + 182, { peso: 700, tam: 30, color: '#c8d3de', max: IW })
    const TX = M + CORTE + 40, TW = PW - CORTE - 70, oscuro = '#0a1a28'
    if (d.codigo) {
      texto(ctx, 'TU CÓDIGO', TX, Y + 62, { peso: 900, tam: 30, color: 'rgba(10,26,40,.75)', esp: 3, max: TW })
      texto(ctx, d.codigo, TX, Y + 142, { peso: 900, tam: 70, color: oscuro, max: TW })
    } else {
      ctx.save(); ctx.translate(TX + TW / 2, Y + PH / 2); ctx.rotate(-0.08)
      ctx.strokeStyle = oscuro; ctx.lineWidth = 5; rr(ctx, -TW / 2, -46, TW, 92, 14); ctx.stroke()
      texto(ctx, 'ÚLTIMO LLAMADO', 0, 16, { peso: 900, tam: 42, color: oscuro, alin: 'center', max: TW - 36, esp: 2 })
      ctx.restore()
    }

    // Una sola acción, en texto dorado (no parece botón).
    texto(ctx, 'Responde este chat y te lo aplico →', M, 900, { peso: 900, tam: 50, color: acento, max: W - 2 * M })
    ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.fillRect(M, 968, W - 2 * M, 2)
    texto(ctx, '✚  Asistencia médica internacional 24/7', M, 1028, { peso: 800, tam: 32, max: 640 })
    texto(ctx, 'segurosfly.com', W - M, 1028, { peso: 900, tam: 32, color: acento, alin: 'right' })
  }

  /* Versión envuelta (la pieza base escalada sobre fondo negro): solo para la variante «suma». */
  function dibujarChatEnvuelto(cv, d) {
    const {acento, brillo} = d.paleta
    const base = document.createElement('canvas'); dibujarBase(base, d)
    cv.width = 1080; cv.height = 1080
    const ctx = cv.getContext('2d')
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, 1080, 1080)
    const r = ctx.createRadialGradient(540, 1080, 30, 540, 1080, 760); r.addColorStop(0, 'rgba(106,156,217,.4)'); r.addColorStop(0.4, 'rgba(18,53,80,.75)'); r.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = r; ctx.fillRect(0, 0, 1080, 1080)
    const gl = ctx.createRadialGradient(540, 120, 10, 540, 120, 520); gl.addColorStop(0, brillo); gl.addColorStop(1, 'rgba(248,177,51,0)')
    ctx.fillStyle = gl; ctx.fillRect(0, 0, 1080, 300)
    texto(ctx, 'TIENES UN', 540, 150, { peso: 800, tam: 30, color: acento, alin: 'center', esp: 6 })
    texto(ctx, d.diseno === 'suma' ? 'CUPÓN EXTRA' : `${d.pct}% EXTRA`, 540, 240, { peso: 900, tam: 96, color: '#fff', alin: 'center', estilo: 'italic', max: 980 })
    ctx.drawImage(base, 0, 0, 1600, 837, 0, 290, 1080, 565)
    texto(ctx, 'Responde este chat para aplicarlo', 540, 950, { peso: 800, tam: 34, alin: 'center' })
    texto(ctx, 'Adicional al descuento de la Promo Año Nuevo', 540, 1000, { peso: 600, tam: 24, color: '#c8ccd2', alin: 'center' })
  }

  function render() {
    const plus = ['plus', 'vidrio'].includes($('cu-diseno').value)
    if (plus) $('cu-formato').value = 'hsm'
    $('cu-formato').disabled = plus
    for (const [id, ver] of [['cu-horas-campo', $('cu-vig').value === 'horas'], ['cu-vence-campo', $('cu-vig').value === 'fecha'],
      ['cu-foto-campo', plus], ['cu-frase-campo', plus], ['cu-seg-campo', !plus]]) $(id).hidden = !ver
    if ($('cu-desc-campo')) $('cu-desc-campo').style.display = $('cu-diseno').value === 'suma' ? '' : 'none'
    const valido = $('cu-form').checkValidity()
    $('cu-jpg').disabled = $('cu-copiar').disabled = !valido
    $('cu-estado').textContent = valido ? '' : 'Completa el porcentaje y una vigencia dentro de la Promo Año Nuevo para generar el pase.'
    const d = datos()
    $('cu-mensaje').value = valido ? mensajeCupon(d) : ''
    $('cu-copiar-mensaje').disabled = !valido
    if (!valido) d.pct = '—'
    const cv = $('cu-canvas')
    if (d.formato === 'chat') dibujarChat(cv, d); else dibujarBase(cv, d)

  }

  function nombreArchivo() {
    const d = datos()
    const f = `${d.vence.getFullYear()}${String(d.vence.getMonth() + 1).padStart(2, '0')}${String(d.vence.getDate()).padStart(2, '0')}`
    const cli = d.cliente ? '-' + d.cliente.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w]+/g, '-').toLowerCase().replace(/-+$/,'') : ''
    return `cupon-ano-nuevo-${d.diseno}-${d.pct}pct-${d.horas ? d.horas + 'h' : f}${cli}-${d.formato === 'chat' ? '1080x1080' : '1600x837'}.jpg`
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
      const desde = [c.desde, '2027-01-01'].sort().pop()
      const fin = [c.hasta, '2027-02-28'].sort()[0]
      if (fin < desde || fin < diaBogota()) throw new Error('El cupón está vencido o su vigencia queda fuera de la Promo Año Nuevo.')
      inicioImportado = desde
      $('cu-pct').min = '0.01'
      $('cu-pct').max = '100'
      $('cu-pct').value = c.porcentaje
      $('cu-codigo').value = c.codigo
      $('cu-pct').readOnly = $('cu-codigo').readOnly = true
      $('cu-vig').value = 'fecha'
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
    if (A.fondo) imgs.fondo = await cargar(A.fondo)
    imgs.fotos = {}
    imgs.vidrio = {}
    for (const [id, src] of Object.entries(A.fotos || {})) imgs.fotos[id] = await cargar(src)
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
