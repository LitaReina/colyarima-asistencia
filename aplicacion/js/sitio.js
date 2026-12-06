/* Funciones del sitio informativo. */
(function () {
  'use strict';

  // Identificador del video de YouTube del equipo (lo que va después de "v=" en el enlace).
  const VIDEO_YOUTUBE = '0XLp6ebitZs';

  document.addEventListener('DOMContentLoaded', () => {
    // Botones para copiar código
    document.querySelectorAll('.btn-copiar').forEach(b => b.addEventListener('click', async () => {
      const texto = b.parentElement.querySelector('pre').innerText;
      try { await navigator.clipboard.writeText(texto); } catch (e) {
        const t = document.createElement('textarea'); t.value = texto; document.body.appendChild(t); t.select(); document.execCommand('copy'); t.remove();
      }
      const antes = b.innerHTML; b.innerHTML = '<i class="bi bi-check2"></i> Copiado';
      setTimeout(() => { b.innerHTML = antes; }, 1800);
    }));

    // Video principal
    document.querySelectorAll('[data-video-principal]').forEach(caja => {
      if (!VIDEO_YOUTUBE) return;
      caja.innerHTML = `<div class="ratio ratio-16x9"><iframe src="https://www.youtube-nocookie.com/embed/${VIDEO_YOUTUBE}" title="Video de demostración de Asistencia Colyarima" allow="accelerometer; encrypted-media; gyroscope; picture-in-picture" allowfullscreen loading="lazy"></iframe></div>`;
    });

    const anio = document.getElementById('anio');
    if (anio) anio.textContent = new Date().getFullYear();
  });

  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
  }
})();
