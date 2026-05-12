export function initTabs({ qs, getFormParams, fetchCoberturaTelegram }) {
  document.querySelectorAll('#dashboardTabs [data-tab]').forEach(btn => {
    btn.addEventListener('click', async () => {
      document.querySelectorAll('#dashboardTabs .nav-link')
        .forEach(b => b.classList.remove('active'));

      btn.classList.add('active');

      const tab = btn.dataset.tab;

      qs('#tabSeguimiento').classList.toggle('d-none', tab !== 'seguimiento');
      qs('#tabCobertura').classList.toggle('d-none', tab !== 'cobertura');

      if (tab === 'cobertura') {
        const p = getFormParams();
        await fetchCoberturaTelegram(p);
      }
    });
  });
}