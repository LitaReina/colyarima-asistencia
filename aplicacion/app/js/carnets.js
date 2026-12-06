/* Fotos y carnets: carga de fotos, diseñador de la tarjeta, JPG para la impresora de PVC, entregas y duplicados. */
(async function () {
  'use strict';
  const { esc, aviso, errorAmigable, fechaLarga } = App;
  const $ = id => document.getElementById(id);
  let u, fotos = [], D = null, CAMPOS = {}, inst = '', anio = '', sel = null;
  try { u = await App.exigirRol('secretaria'); } catch (e) { return; }

  // ---------- Dibujo de la tarjeta (se usa en la vista previa y en el JPG final) ----------
  const PX = { largo: 1011, corto: 638 }; // 85,6 × 54 mm a 300 ppp
  const medidas = o => (o === 'horizontal' ? { W: PX.largo, H: PX.corto } : { W: PX.corto, H: PX.largo });
  const cacheImg = new Map();
  function imagen(src) {
    if (!src) return Promise.resolve(null);
    if (cacheImg.has(src)) return cacheImg.get(src);
    const p = new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
    cacheImg.set(src, p); return p;
  }
  function cubrir(ctx, img, x, y, w, h) {
    const k = Math.max(w / img.width, h / img.height); const sw = w / k, sh = h / k;
    ctx.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, x, y, w, h);
  }
  function valor(clave, e) {
    return { nombres: e.nombres, apellidos: e.apellidos, documento: e.documento ? `Doc. ${e.documento}` : '', grupo: `Grado ${e.grupo}`, sede: `Sede ${e.sede}`, anio: String(anio), codigo: e.codigo, institucion: inst }[clave] || '';
  }
  async function dibujarFrente(cv, d, e) {
    const { W, H } = medidas(d.orientacion); cv.width = W; cv.height = H;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, W, H);
    const fondo = await imagen(d.fondo_frente);
    if (fondo) cubrir(ctx, fondo, 0, 0, W, H);
    else {
      // Fondo por defecto: franja con el color del colegio y una línea dorada abajo.
      ctx.fillStyle = d.color_fondo; ctx.fillRect(0, 0, W, H * 0.115); ctx.fillRect(0, H * 0.965, W, H * 0.035);
      ctx.fillStyle = '#f2b705'; ctx.fillRect(0, H * 0.115, W, H * 0.008);
      const escudo = await imagen('../img/escudo.png');
      if (escudo) { ctx.globalAlpha = 0.07; const s = Math.min(W, H) * 0.8; ctx.drawImage(escudo, (W - s) / 2, (H - s) / 2 + H * 0.05, s, s); ctx.globalAlpha = 1; }
    }
    for (const c of d.campos) {
      const x = c.x / 100 * W, y = c.y / 100 * H, w = c.w / 100 * W, h = c.h / 100 * H;
      if (c.clave === 'foto') {
        const f = await imagen(e.foto);
        ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
        if (f) cubrir(ctx, f, x, y, w, h); else { ctx.fillStyle = '#e8edf3'; ctx.fillRect(x, y, w, h); ctx.fillStyle = '#8a939e'; ctx.font = `${Math.round(h * 0.09)}px "Source Sans 3", Arial`; ctx.textAlign = 'center'; ctx.fillText('Sin foto', x + w / 2, y + h / 2); }
        ctx.restore(); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4; ctx.strokeRect(x, y, w, h);
      } else if (c.clave === 'codigo_barras') {
        const b = document.createElement('canvas');
        try { JsBarcode(b, e.codigo, { format: 'CODE128', displayValue: true, margin: 6, height: 80, fontSize: 20, background: '#ffffff' }); ctx.drawImage(b, x, y, w, h); }
        catch (er) { ctx.fillStyle = '#b8352a'; ctx.fillText('Código no válido', x, y + h / 2); }
      } else {
        const t = valor(c.clave, e); if (!t) continue;
        let px = (c.tamano || 5) / 100 * W;
        ctx.font = `${c.negrita ? '700' : '400'} ${px}px "Source Sans 3", Arial`;
        while (ctx.measureText(t).width > w && px > 8) { px -= 1; ctx.font = `${c.negrita ? '700' : '400'} ${px}px "Source Sans 3", Arial`; }
        ctx.fillStyle = c.color || '#000'; ctx.textBaseline = 'middle'; ctx.textAlign = c.alinear || 'center';
        ctx.fillText(t, c.alinear === 'left' ? x : c.alinear === 'right' ? x + w : x + w / 2, y + h / 2);
      }
    }
    return cv;
  }
  async function dibujarReverso(cv, d) {
    const { W, H } = medidas(d.orientacion); cv.width = W; cv.height = H;
    const ctx = cv.getContext('2d'); ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, W, H);
    const fondo = await imagen(d.fondo_reverso);
    if (fondo) { cubrir(ctx, fondo, 0, 0, W, H); return cv; }
    ctx.fillStyle = d.color_fondo; ctx.fillRect(0, 0, W, H * 0.09);
    const escudo = await imagen('../img/escudo.png'); const s = Math.min(W, H) * 0.32;
    if (escudo) ctx.drawImage(escudo, (W - s) / 2, H * 0.14, s, s);
    ctx.fillStyle = '#1d2430'; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    const lineas = [[inst, 700, 0.055], ['San Vicente de Chucurí, Santander', 400, 0.04], ['', 400, 0.03], ['Este carnet es personal e intransferible.', 400, 0.04], ['Debe presentarse al ingresar al colegio.', 400, 0.04], ['Si lo encuentra, por favor devuélvalo', 400, 0.04], ['a la secretaría del colegio.', 400, 0.04]];
    let y = H * 0.14 + s + H * 0.04;
    lineas.forEach(([t, peso, k]) => { const px = k * W; ctx.font = `${peso} ${px}px "Source Sans 3", Arial`; ctx.fillText(t, W / 2, y, W * 0.9); y += px * 1.35; });
    return cv;
  }

  // ---------- Fotos ----------
  async function cargarFotos() {
    fotos = (await Almacen.llamar('fotos_estado')).estudiantes;
    const grupos = [...new Map(fotos.map(e => [e.grupo_id, e.grupo])).entries()];
    if (!$('f-grupo-fotos').options.length) {
      const op = grupos.map(([id, n]) => `<option value="${id}">${esc(n)}</option>`).join('');
      $('f-grupo-fotos').innerHTML = '<option value="">Todos</option>' + op; $('g-grupo').innerHTML = op;
    }
    const g = Number($('f-grupo-fotos').value) || null;
    const lista = fotos.filter(e => !g || e.grupo_id === g);
    const sin = lista.filter(e => !e.foto).length;
    $('resumen-fotos').innerHTML = `${lista.length - sin} de ${lista.length} con foto${sin ? ` · <span class="text-danger">${sin} pendiente(s)</span>` : ''}`;
    $('rejilla-fotos').innerHTML = lista.map(e => `<div class="col-6 col-sm-4 col-md-3 col-xl-2"><div class="panel p-2 h-100">
      ${e.foto ? `<img class="foto-tarjeta" src="${e.foto}" alt="Foto de ${esc(e.nombres)}">` : '<div class="foto-tarjeta"><i class="bi bi-person-bounding-box fs-1"></i></div>'}
      <div class="small mt-1 lh-sm"><strong>${esc(e.nombres.split(' ')[0])} ${esc(e.apellidos.split(' ')[0])}</strong><br><span class="text-secondary">${esc(e.grupo)} · <span class="mono">${esc(e.codigo)}</span></span></div>
      <button class="btn btn-sm btn-outline-primary w-100 mt-1" data-foto="${e.id}"><i class="bi bi-camera"></i> ${e.foto ? 'Cambiar' : 'Subir'}</button></div></div>`).join('');
    $('rejilla-fotos').querySelectorAll('[data-foto]').forEach(b => b.addEventListener('click', () => { $('foto-una').dataset.id = b.dataset.foto; $('foto-una').value = ''; $('foto-una').click(); }));
  }
  $('f-grupo-fotos').addEventListener('change', () => cargarFotos().catch(errorAmigable));
  $('foto-una').addEventListener('change', async () => {
    const f = $('foto-una').files[0]; if (!f) return;
    try { const a = await App.leerArchivo(f, 300); await Almacen.llamar('subir_foto', { estudiante_id: Number($('foto-una').dataset.id), data: a.data }); aviso('Foto guardada.'); await cargarFotos(); await prevDiseno(); } catch (e) { errorAmigable(e); }
  });
  $('fotos-lote').addEventListener('change', async () => {
    const archivos = [...$('fotos-lote').files]; if (!archivos.length) return;
    try {
      const lista = []; for (const f of archivos) { const a = await App.leerArchivo(f, 300); lista.push({ nombre: f.name, data: a.data }); }
      const r = await Almacen.llamar('subir_fotos_lote', { fotos: lista });
      aviso(`${r.cargadas} foto(s) asignadas.${r.sin_estudiante.length ? ` Sin estudiante con ese usuario: ${r.sin_estudiante.join(', ')}.` : ''}`, r.sin_estudiante.length ? 'aviso' : 'ok');
      $('fotos-lote').value = ''; await cargarFotos();
    } catch (e) { errorAmigable(e); }
  });

  // ---------- Diseñador ----------
  const ejemplo = () => fotos.find(e => e.foto) || fotos[0];
  async function cargarDiseno() {
    const r = await Almacen.llamar('carnet_diseno'); D = r.diseno; CAMPOS = r.campos; inst = r.institucion; anio = r.anio;
    pintarControles(); await prevDiseno();
  }
  function pintarControles() {
    $('o-v').checked = D.orientacion === 'vertical'; $('o-h').checked = D.orientacion === 'horizontal';
    $('color-fondo').value = D.color_fondo || '#0b5fa5';
    $('lista-campos').innerHTML = Object.entries(CAMPOS).map(([k, n]) => `<div class="form-check"><input class="form-check-input" type="checkbox" id="cc-${k}" data-campo="${k}" ${D.campos.some(c => c.clave === k) ? 'checked' : ''}><label class="form-check-label small" for="cc-${k}">${esc(n)}</label></div>`).join('');
    $('lista-campos').querySelectorAll('[data-campo]').forEach(c => c.addEventListener('change', () => {
      if (c.checked) D.campos.push({ clave: c.dataset.campo, x: 10, y: 45, w: c.dataset.campo === 'foto' ? 35 : 80, h: c.dataset.campo === 'foto' ? 30 : (c.dataset.campo === 'codigo_barras' ? 14 : 6), tamano: 4.5, color: '#0b2540', negrita: false, alinear: 'center' });
      else D.campos = D.campos.filter(x => x.clave !== c.dataset.campo);
      sel = null; prevDiseno();
    }));
  }
  let pendiente = null;
  function prevDiseno() {
    clearTimeout(pendiente);
    return new Promise(res => { pendiente = setTimeout(async () => { await pintarPrevia(); res(); }, 60); });
  }
  async function pintarPrevia() {
    if (!D || !fotos.length) return;
    const cv = $('cv-frente'); await dibujarFrente(cv, D, ejemplo());
    const escala = D.orientacion === 'horizontal' ? 0.5 : 0.42;
    cv.style.width = `${Math.round(cv.width * escala)}px`; cv.style.height = `${Math.round(cv.height * escala)}px`;
    await dibujarReverso($('cv-reverso'), D);
    $('capa').innerHTML = D.campos.map((c, i) => `<div class="campo-carnet ${sel === i ? 'sel' : ''}" data-i="${i}" style="left:${c.x}%;top:${c.y}%;width:${c.w}%;height:${c.h}%" tabindex="0" aria-label="${esc(CAMPOS[c.clave])}"><span class="etq">${esc(CAMPOS[c.clave])}</span><span class="asa" data-asa="${i}"></span></div>`).join('');
    $('capa').querySelectorAll('.campo-carnet').forEach(el => el.addEventListener('pointerdown', arrastrar));
    panelCampo();
  }
  function arrastrar(ev) {
    ev.preventDefault();
    const i = Number(ev.currentTarget.dataset.i); const redim = !!ev.target.dataset.asa; sel = i;
    const caja = $('capa').getBoundingClientRect(); const c = D.campos[i]; const x0 = ev.clientX, y0 = ev.clientY; const ini = { ...c };
    const el = ev.currentTarget; $('capa').querySelectorAll('.campo-carnet').forEach(x => x.classList.toggle('sel', x === el)); panelCampo();
    const mover = e2 => {
      const dx = (e2.clientX - x0) / caja.width * 100, dy = (e2.clientY - y0) / caja.height * 100;
      if (redim) { c.w = Math.max(4, Math.min(100 - c.x, ini.w + dx)); c.h = Math.max(3, Math.min(100 - c.y, ini.h + dy)); }
      else { c.x = Math.max(0, Math.min(100 - c.w, ini.x + dx)); c.y = Math.max(0, Math.min(100 - c.h, ini.y + dy)); }
      Object.assign(el.style, { left: c.x + '%', top: c.y + '%', width: c.w + '%', height: c.h + '%' });
    };
    const soltar = () => { window.removeEventListener('pointermove', mover); window.removeEventListener('pointerup', soltar); prevDiseno(); };
    window.addEventListener('pointermove', mover); window.addEventListener('pointerup', soltar);
  }
  function panelCampo() {
    const c = sel !== null ? D.campos[sel] : null;
    $('panel-campo').hidden = !c || ['foto', 'codigo_barras'].includes(c.clave);
    if (!c) return;
    $('t-campo').textContent = CAMPOS[c.clave];
    $('cp-tamano').value = c.tamano || 5; $('cp-color').value = c.color || '#000000'; $('cp-alinear').value = c.alinear || 'center'; $('cp-negrita').checked = !!c.negrita;
  }
  ['cp-tamano', 'cp-color', 'cp-alinear', 'cp-negrita'].forEach(id => $(id).addEventListener('input', () => {
    const c = D.campos[sel]; if (!c) return;
    Object.assign(c, { tamano: Number($('cp-tamano').value), color: $('cp-color').value, alinear: $('cp-alinear').value, negrita: $('cp-negrita').checked }); prevDiseno();
  }));
  document.querySelectorAll('[name=orient]').forEach(r => r.addEventListener('change', () => { D.orientacion = r.value; prevDiseno(); }));
  $('color-fondo').addEventListener('input', () => { D.color_fondo = $('color-fondo').value; prevDiseno(); });
  ['frente', 'reverso'].forEach(lado => $('fondo-' + lado).addEventListener('change', async () => {
    const f = $('fondo-' + lado).files[0]; if (!f) return;
    try { const a = await App.leerArchivo(f, 1011); D['fondo_' + lado] = a.data; prevDiseno(); } catch (e) { errorAmigable(e); }
  }));
  $('quitar-fondos').addEventListener('click', () => { D.fondo_frente = null; D.fondo_reverso = null; $('fondo-frente').value = ''; $('fondo-reverso').value = ''; prevDiseno(); });
  $('guardar-diseno').addEventListener('click', async () => { try { await Almacen.llamar('guardar_diseno', { diseno: D }); aviso(`Diseño del carnet ${anio} guardado.`); } catch (e) { errorAmigable(e); } });
  $('diseno-defecto').addEventListener('click', async () => { try { const r = await Almacen.llamar('diseno_por_defecto'); D = r.diseno; sel = null; pintarControles(); await prevDiseno(); aviso('Se restauró el diseño por defecto.'); } catch (e) { errorAmigable(e); } });

  // ---------- Generar JPG ----------
  const nombreArchivo = e => `${e.codigo}_${(e.apellidos + '_' + e.nombres).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9]+/g, '_')}.jpg`;
  const aBlob = cv => new Promise(res => cv.toBlob(res, 'image/jpeg', 0.92));
  function descargar(blob, nombre) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nombre; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500); }

  async function previas() {
    const r = await Almacen.llamar('carnets_datos', { grupo_id: Number($('g-grupo').value) });
    $('previas').innerHTML = '';
    for (const e of r.estudiantes) {
      const cv = await dibujarFrente(document.createElement('canvas'), r.diseno, e);
      cv.className = 'carnet-mini'; cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', `Carnet de ${e.nombres} ${e.apellidos}`);
      const fig = document.createElement('figure'); fig.className = 'm-0 text-center small';
      fig.append(cv); const cap = document.createElement('figcaption'); cap.textContent = `${e.nombres.split(' ')[0]} ${e.apellidos.split(' ')[0]}${e.foto ? '' : ' (sin foto)'}`; fig.append(cap);
      $('previas').append(fig);
    }
    $('estado-gen').textContent = `${r.estudiantes.length} carnet(s) del grupo. ${r.estudiantes.filter(e => !e.foto).length} sin foto.`;
    return r;
  }
  $('g-grupo').addEventListener('change', () => previas().catch(errorAmigable));
  $('btn-zip').addEventListener('click', async () => {
    try {
      const r = await Almacen.llamar('carnets_datos', { grupo_id: Number($('g-grupo').value) });
      const zip = new JSZip(); let n = 0;
      for (const e of r.estudiantes) { $('estado-gen').textContent = `Generando ${++n} de ${r.estudiantes.length}…`; zip.file(nombreArchivo(e), await aBlob(await dibujarFrente(document.createElement('canvas'), r.diseno, e))); }
      zip.file('reverso.jpg', await aBlob(await dibujarReverso(document.createElement('canvas'), r.diseno)));
      descargar(await zip.generateAsync({ type: 'blob' }), `carnets_${$('g-grupo').selectedOptions[0].textContent.replace(/[^0-9A-Za-z]+/g, '_')}_${anio}.zip`);
      $('estado-gen').textContent = `Listo: ${r.estudiantes.length} carnets y el reverso en un ZIP.`;
    } catch (e) { errorAmigable(e); }
  });
  $('btn-reverso').addEventListener('click', async () => { try { const d = (await Almacen.llamar('carnet_diseno')).diseno; descargar(await aBlob(await dibujarReverso(document.createElement('canvas'), d)), `reverso_${anio}.jpg`); } catch (e) { errorAmigable(e); } });
  $('btn-entregados').addEventListener('click', async () => {
    try { const r = await Almacen.llamar('carnets_datos', { grupo_id: Number($('g-grupo').value) }); const x = await Almacen.llamar('registrar_entrega', { ids: r.estudiantes.map(e => e.id) }); aviso(`${x.registrados} carnets marcados como entregados.`); await entregas(); } catch (e) { errorAmigable(e); }
  });

  // ---------- Entregas y duplicados ----------
  async function entregas() {
    const r = await Almacen.llamar('entregas');
    if (!$('du-motivo').options.length) $('du-motivo').innerHTML = Object.entries(r.motivos).map(([k, v]) => `<option value="${k}">${esc(v)}</option>`).join('');
    const dups = r.historial.filter(h => h.tipo === 'duplicado').length;
    const k = (cls, n, et) => `<div class="col-6 col-lg-3"><div class="kpi ${cls}"><div class="numero">${n}</div><div class="etiqueta">${et}</div></div></div>`;
    $('kpis-carnet').innerHTML = k('verde', `${r.entregados}/${r.total}`, `Carnets ${r.anio} entregados`) + k('ambar', dups, 'Duplicados en el año') + k('rojo', r.mas_duplicados.filter(x => x.duplicados >= 2).length, 'Estudiantes con 2 o más duplicados');
    $('mas-dup').innerHTML = r.mas_duplicados.length ? r.mas_duplicados.map(x => `<div class="motivo-riesgo"><span class="pts">${x.duplicados}</span><span>${esc(x.estudiante.nombres)} ${esc(x.estudiante.apellidos)} (${esc(x.estudiante.grupo)})</span></div>`).join('') : '<p class="text-secondary mb-0">Nadie ha pedido duplicado.</p>';
    $('tabla-entregas').innerHTML = r.historial.slice(0, 60).map(h => `<tr><td class="small">${esc(h.fecha)}</td><td>${esc(h.estudiante.nombres)} ${esc(h.estudiante.apellidos)} <span class="text-secondary">(${esc(h.estudiante.grupo)})</span></td>
      <td>${h.tipo === 'original' ? '<span class="estado ok">Original</span>' : `<span class="estado aviso">Duplicado n.° ${h.numero}</span>`}</td><td class="small">${esc(h.motivo_nombre || '—')}</td></tr>`).join('');
  }
  $('form-dup').addEventListener('submit', async ev => {
    ev.preventDefault();
    const e = fotos.find(x => `${x.nombres} ${x.apellidos} (${x.grupo})` === $('du-est').value);
    if (!e) { aviso('Elija el estudiante de la lista.', 'aviso'); return; }
    try {
      const r = await Almacen.llamar('registrar_duplicado', { estudiante_id: e.id, motivo: $('du-motivo').value, observacion: $('du-obs').value });
      const datos = await Almacen.llamar('carnets_datos', { ids: [e.id] });
      descargar(await aBlob(await dibujarFrente(document.createElement('canvas'), datos.diseno, datos.estudiantes[0])), nombreArchivo(datos.estudiantes[0]).replace('.jpg', `_duplicado${r.numero}.jpg`));
      aviso(`Duplicado n.° ${r.numero} registrado. Se descargó el JPG.`); $('form-dup').reset(); await entregas();
    } catch (er) { errorAmigable(er); }
  });

  try {
    await cargarFotos();
    $('lista-est-c').innerHTML = fotos.map(e => `<option value="${esc(`${e.nombres} ${e.apellidos} (${e.grupo})`)}">`).join('');
    await cargarDiseno(); await entregas();
    document.querySelector('[data-bs-target="#p-generar"]').addEventListener('shown.bs.tab', () => previas().catch(errorAmigable));
    document.querySelector('[data-bs-target="#p-diseno"]').addEventListener('shown.bs.tab', () => prevDiseno());
    if (location.hash) { const b = document.querySelector(`[data-bs-target="${location.hash}"]`); if (b) bootstrap.Tab.getOrCreateInstance(b).show(); }
  } catch (e) { errorAmigable(e); }
})();
