// A small summary tile, e.g.  [icon]  Calories burned  1,240 kcal
function StatCard({ icon, label, value, unit, hint, variant = 'primary' }) {
  return (
    <div className="card hp-card h-100">
      <div className="card-body d-flex align-items-center gap-3">
        <span className={`hp-feature-icon flex-shrink-0 hp-icon-${variant}`}>
          <i className={`bi ${icon}`} aria-hidden="true"></i>
        </span>
        <div>
          <div className="hp-label-muted">{label}</div>
          <div className="fs-4 fw-bold lh-sm">
            {value}
            {unit && <span className="fs-6 fw-normal text-secondary ms-1">{unit}</span>}
          </div>
          {hint && <div className="small text-secondary">{hint}</div>}
        </div>
      </div>
    </div>
  );
}

export default StatCard;
