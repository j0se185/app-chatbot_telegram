export function crearPaginacion({
  qs,
  getCurrentPage,
  setCurrentPage,
  getPageSize,
  setPageSize,
  getTotalRows,
  setTotalRows,
  onChange
}) {
  function getTotalPages() {
    return Math.max(1, Math.ceil(getTotalRows() / getPageSize()));
  }

  function updatePageInfo(total) {
    setTotalRows(Number(total || 0));

    const totalRows = getTotalRows();
    const currentPage = getCurrentPage();
    const pageSize = getPageSize();

    const from = totalRows === 0 ? 0 : ((currentPage - 1) * pageSize) + 1;
    const to = Math.min(currentPage * pageSize, totalRows);

    qs('#pageInfo').textContent = `Elementos mostrados ${from} - ${to} de ${totalRows}`;
  }

  function renderPageNumbers() {
    const totalPages = getTotalPages();
    const container = qs('#pageNumbers');
    if (!container) return;

    const currentPage = getCurrentPage();

    let start = Math.max(1, currentPage - 1);
    let end = Math.min(totalPages, currentPage + 1);

    if (currentPage === 1) end = Math.min(totalPages, 3);
    if (currentPage === totalPages) start = Math.max(1, totalPages - 2);

    const buttons = [];

    for (let i = start; i <= end; i++) {
      buttons.push(`
        <button type="button"
                class="btn btn-outline-secondary ${i === currentPage ? 'active' : ''}"
                data-page="${i}">
          ${i}
        </button>
      `);
    }

    container.innerHTML = buttons.join('');
  }

  function updatePaginationControls() {
    const currentPage = getCurrentPage();
    const totalPages = getTotalPages();

    qs('#btnFirstPage').disabled = currentPage <= 1;
    qs('#btnPrevPage').disabled = currentPage <= 1;
    qs('#btnNextPage').disabled = currentPage >= totalPages;
    qs('#btnLastPage').disabled = currentPage >= totalPages;

    renderPageNumbers();
  }

  function resetPagination() {
    setCurrentPage(1);
  }

  function initPaginationEvents() {
    qs('#pageSizeSelect')?.addEventListener('change', () => {
      setPageSize(parseInt(qs('#pageSizeSelect').value, 10) || 30);
      setCurrentPage(1);
      onChange();
    });

    qs('#btnFirstPage')?.addEventListener('click', () => {
      if (getCurrentPage() === 1) return;
      setCurrentPage(1);
      onChange();
    });

    qs('#btnPrevPage')?.addEventListener('click', () => {
      if (getCurrentPage() <= 1) return;
      setCurrentPage(getCurrentPage() - 1);
      onChange();
    });

    qs('#btnNextPage')?.addEventListener('click', () => {
      if (getCurrentPage() >= getTotalPages()) return;
      setCurrentPage(getCurrentPage() + 1);
      onChange();
    });

    qs('#btnLastPage')?.addEventListener('click', () => {
      const totalPages = getTotalPages();
      if (getCurrentPage() >= totalPages) return;
      setCurrentPage(totalPages);
      onChange();
    });

    qs('#pageNumbers')?.addEventListener('click', (ev) => {
      const btn = ev.target.closest('[data-page]');
      if (!btn) return;

      const page = parseInt(btn.dataset.page, 10);
      if (!page || page === getCurrentPage()) return;

      setCurrentPage(page);
      onChange();
    });
  }

  return {
    getTotalPages,
    updatePageInfo,
    updatePaginationControls,
    resetPagination,
    initPaginationEvents
  };
}