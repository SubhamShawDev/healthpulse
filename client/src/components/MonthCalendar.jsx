import { dayKey } from '../utils/care';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

// A simple month calendar. "counts" maps "YYYY-MM-DD" -> number of items on that day.
// Clicking a day calls onSelect(dayKey).
function MonthCalendar({ month, onMonthChange, counts = {}, selected, onSelect, label = 'items' }) {
  const year = month.getFullYear();
  const monthIndex = month.getMonth();
  const first = new Date(year, monthIndex, 1);
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const offset = (first.getDay() + 6) % 7; // Monday first
  const today = dayKey(new Date());

  const cells = [];
  for (let i = 0; i < offset; i += 1) cells.push(null);
  for (let d = 1; d <= daysInMonth; d += 1) cells.push(new Date(year, monthIndex, d));
  while (cells.length % 7 !== 0) cells.push(null);
  const weeks = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));

  const title = first.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });

  return (
    <div>
      <div className="d-flex justify-content-between align-items-center mb-2">
        <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => onMonthChange(new Date(year, monthIndex - 1, 1))} aria-label="Previous month">
          <i className="bi bi-chevron-left" aria-hidden="true"></i>
        </button>
        <h3 className="h6 fw-semibold mb-0" aria-live="polite">{title}</h3>
        <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => onMonthChange(new Date(year, monthIndex + 1, 1))} aria-label="Next month">
          <i className="bi bi-chevron-right" aria-hidden="true"></i>
        </button>
      </div>
      <table className="table table-bordered text-center mb-0 hp-calendar">
        <caption className="visually-hidden">{title}</caption>
        <thead>
          <tr>{WEEKDAYS.map((w) => <th key={w} scope="col" className="small">{w}</th>)}</tr>
        </thead>
        <tbody>
          {weeks.map((week, wi) => (
            // eslint-disable-next-line react/no-array-index-key
            <tr key={wi}>
              {week.map((date, di) => {
                if (!date) return <td key={`e${di}`} className="bg-light"></td>; // eslint-disable-line react/no-array-index-key
                const key = dayKey(date);
                const count = counts[key] || 0;
                return (
                  <td key={key} className="p-0">
                    <button type="button"
                      className={`btn btn-sm w-100 h-100 rounded-0 py-2 ${selected === key ? 'btn-primary' : count ? 'hp-calendar-has' : 'btn-light'} ${key === today ? 'fw-bold' : ''}`}
                      onClick={() => onSelect(key)} aria-pressed={selected === key}
                      aria-label={`${date.toLocaleDateString(undefined, { dateStyle: 'full' })}: ${count} ${label}`}>
                      {date.getDate()}
                      {count > 0 && <span className="d-block small lh-1">{count}</span>}
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default MonthCalendar;
