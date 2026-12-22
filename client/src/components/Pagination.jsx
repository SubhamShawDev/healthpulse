// Previous / page numbers / Next buttons. Hidden when there is only one page.
function Pagination({ page, pages, onChange, label = 'Pages' }) {
  if (pages <= 1) return null;

  const numbers = [];
  for (let i = 1; i <= pages; i += 1) numbers.push(i);

  return (
    <nav aria-label={label}>
      <ul className="pagination justify-content-center mb-0 flex-wrap">
        <li className={`page-item ${page === 1 ? 'disabled' : ''}`}>
          <button type="button" className="page-link" onClick={() => onChange(page - 1)} disabled={page === 1}>
            Previous
          </button>
        </li>
        {numbers.map((n) => (
          <li key={n} className={`page-item ${n === page ? 'active' : ''}`}>
            <button
              type="button"
              className="page-link"
              onClick={() => onChange(n)}
              aria-current={n === page ? 'page' : undefined}
              aria-label={`Page ${n}`}
            >
              {n}
            </button>
          </li>
        ))}
        <li className={`page-item ${page === pages ? 'disabled' : ''}`}>
          <button type="button" className="page-link" onClick={() => onChange(page + 1)} disabled={page === pages}>
            Next
          </button>
        </li>
      </ul>
    </nav>
  );
}

export default Pagination;
