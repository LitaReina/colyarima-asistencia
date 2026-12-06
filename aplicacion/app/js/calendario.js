/* Calendario escolar: festivos de Colombia, niveles, bloques de clase y jornada única.
   Funciones puras, usadas por el modo demostración y por las pantallas. */
(function () {
  'use strict';
  const pad = n => String(n).padStart(2, '0');
  const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const fecha = s => new Date(s + 'T12:00:00');

  // Domingo de Pascua (algoritmo de Meeus/Jones/Butcher).
  function pascua(y) {
    const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4;
    const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
    const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
    const mes = Math.floor((h + l - 7 * m + 114) / 31), dia = ((h + l - 7 * m + 114) % 31) + 1;
    return new Date(y, mes - 1, dia, 12);
  }
  // Ley 51 de 1983 (Ley Emiliani): algunos festivos pasan al lunes siguiente.
  const alLunes = d => { const x = new Date(d); while (x.getDay() !== 1) x.setDate(x.getDate() + 1); return x; };
  const mas = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };

  function festivos(y) {
    const P = pascua(y);
    const lista = [
      [new Date(y, 0, 1, 12), 'Año Nuevo'],
      [alLunes(new Date(y, 0, 6, 12)), 'Reyes Magos'],
      [alLunes(new Date(y, 2, 19, 12)), 'San José'],
      [mas(P, -3), 'Jueves Santo'],
      [mas(P, -2), 'Viernes Santo'],
      [new Date(y, 4, 1, 12), 'Día del Trabajo'],
      [alLunes(mas(P, 39)), 'Ascensión del Señor'],
      [alLunes(mas(P, 60)), 'Corpus Christi'],
      [alLunes(mas(P, 68)), 'Sagrado Corazón'],
      [alLunes(new Date(y, 5, 29, 12)), 'San Pedro y San Pablo'],
      [new Date(y, 6, 20, 12), 'Independencia de Colombia'],
      [new Date(y, 7, 7, 12), 'Batalla de Boyacá'],
      [alLunes(new Date(y, 7, 15, 12)), 'Asunción de la Virgen'],
      [alLunes(new Date(y, 9, 12, 12)), 'Día de la Raza'],
      [alLunes(new Date(y, 10, 1, 12)), 'Todos los Santos'],
      [alLunes(new Date(y, 10, 11, 12)), 'Independencia de Cartagena'],
      [new Date(y, 11, 8, 12), 'Inmaculada Concepción'],
      [new Date(y, 11, 25, 12), 'Navidad']
    ];
    return lista.map(([d, nombre]) => ({ fecha: iso(d), nombre })).sort((a, b) => a.fecha.localeCompare(b.fecha));
  }

  // Grado del grupo: "8°2" → 8, "Transición 1" → 0.
  function grado(nombreGrupo) {
    const t = String(nombreGrupo || '').trim();
    if (/^(transici|tr|0)/i.test(t)) return 0;
    const m = t.match(/^(\d{1,2})/);
    return m ? Number(m[1]) : 0;
  }
  function nivel(nombreGrupo) {
    const g = grado(nombreGrupo);
    return g === 0 ? 'preescolar' : g <= 5 ? 'primaria' : 'secundaria';
  }

  // Bloques según la inducción 2027. La última hora desaparece sin jornada única.
  const BLOQUES = {
    secundaria: {
      bloques: [['07:00', '07:55'], ['07:55', '08:50'], ['08:50', '09:45'], ['10:10', '11:05'], ['11:05', '12:00'], ['12:00', '12:55'], ['12:55', '13:50']],
      descanso: ['09:45', '10:10'], salida: { con: '13:50', sin: '12:50' }
    },
    primaria: {
      // La 3.ª hora queda partida por el descanso: 8:50 a 9:15 y 9:45 a 10:15.
      bloques: [['07:00', '07:55'], ['07:55', '08:50'], ['08:50', '10:15'], ['10:15', '11:10'], ['11:10', '12:05'], ['12:05', '13:00']],
      descanso: ['09:15', '09:45'], salida: { con: '13:00', sin: '12:00' }
    },
    preescolar: {
      bloques: [['07:00', '12:00']],
      descanso: ['08:45', '09:15'], salida: { con: '12:00', sin: '11:00' }
    }
  };
  const NOMBRE_NIVEL = { preescolar: 'Preescolar', primaria: 'Primaria', secundaria: 'Secundaria y media' };
  // Horas vigentes: las de la inducción, o las que secretaría haya ajustado para el año.
  let vigentes = BLOQUES;
  function configurarBloques(ajustados) {
    vigentes = JSON.parse(JSON.stringify(BLOQUES));
    Object.entries(ajustados || {}).forEach(([nivel, b]) => { if (vigentes[nivel] && b && Array.isArray(b.bloques) && b.bloques.length) vigentes[nivel] = b; });
  }
  const bloquesActuales = () => vigentes;

  function bloquesDe(nombreGrupo, conJornadaUnica, ajustes) {
    const b = (ajustes && ajustes.bloques) || vigentes;
    const n = b[nivel(nombreGrupo)];
    const lista = n.bloques.slice();
    if (!conJornadaUnica && lista.length > 1) lista.pop();
    return { bloques: lista, descanso: n.descanso, salida: conJornadaUnica ? n.salida.con : n.salida.sin };
  }

  // Bloque en curso a una hora "HH:MM" (1 a 7), o 0 si no hay clase en ese momento.
  function bloqueActual(nombreGrupo, hora, conJornadaUnica, ajustes) {
    const { bloques } = bloquesDe(nombreGrupo, conJornadaUnica, ajustes);
    const i = bloques.findIndex(([a, b]) => hora >= a && hora < b);
    return i + 1;
  }

  // Hora de corte del día de lluvia: inicio de la 3.ª hora.
  function corteLluvia(nombreGrupo, ajustes) {
    const { bloques } = bloquesDe(nombreGrupo, true, ajustes);
    return bloques[Math.min(2, bloques.length - 1)][0];
  }

  /** Información de un día: si hay clase, festivo, receso o día sin clase, y el periodo. */
  function infoDia(f, cal, sede) {
    const d = fecha(f);
    const fest = festivos(d.getFullYear()).find(x => x.fecha === f);
    const periodo = (cal.periodos || []).find(p => p.inicio <= f && f <= p.fin) || null;
    const sinClase = (cal.dias_sin_clase || []).find(x => x.desde <= f && f <= x.hasta && (!x.sede_id || !sede || x.sede_id === sede));
    let motivo = null;
    if (d.getDay() === 0 || d.getDay() === 6) motivo = 'Fin de semana';
    else if (fest) motivo = `Festivo: ${fest.nombre}`;
    else if (sinClase) motivo = sinClase.motivo;
    else if (!periodo) motivo = 'Fuera de los periodos académicos';
    return { fecha: f, hayClase: !motivo, motivo, periodo, festivo: fest || null, sinClase: sinClase || null };
  }

  const DIAS = ['', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes'];
  const diaSemana = f => { const n = fecha(f).getDay(); return n >= 1 && n <= 5 ? n : 0; };

  // Calendario de ejemplo para la demostración: 10, 10, 10 y 8 semanas.
  function calendarioEjemplo(y) {
    const P = pascua(y);
    const semanaSanta = [iso(mas(P, -6)), iso(mas(P, -1))];
    return {
      periodos: [
        { numero: 1, inicio: `${y}-01-26`, fin: `${y}-04-10`, jornada_unica: true },
        { numero: 2, inicio: `${y}-04-13`, fin: `${y}-06-19`, jornada_unica: true },
        { numero: 3, inicio: `${y}-07-27`, fin: `${y}-10-02`, jornada_unica: true },
        { numero: 4, inicio: `${y}-10-13`, fin: `${y}-12-04`, jornada_unica: true }
      ],
      dias_sin_clase: [
        { id: 1, desde: semanaSanta[0], hasta: semanaSanta[1], tipo: 'receso', motivo: 'Receso de Semana Santa', sede_id: null },
        { id: 2, desde: `${y}-06-22`, hasta: `${y}-07-24`, tipo: 'receso', motivo: 'Vacaciones de mitad de año', sede_id: null },
        { id: 3, desde: `${y}-10-05`, hasta: `${y}-10-09`, tipo: 'receso', motivo: 'Semana de receso de octubre', sede_id: null }
      ]
    };
  }

  window.Calendario = { festivos, grado, nivel, BLOQUES, configurarBloques, bloquesActuales, NOMBRE_NIVEL, bloquesDe, bloqueActual, corteLluvia, infoDia, DIAS, diaSemana, calendarioEjemplo, iso, pascua };
})();
