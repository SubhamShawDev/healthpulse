import { Line } from 'react-chartjs-2';
import { CHART_COLORS } from './chartSetup';
import { VITAL_TYPES } from '../../utils/vitals';

const STATUS_POINT_COLORS = { normal: '#198754', low: '#0dcaf0', elevated: '#ffc107', high: '#dc3545' };

// Line chart of one vital sign over time. Each point is coloured by its status.
// Blood pressure shows two lines (systolic and diastolic).
function VitalChart({ type, points }) {
  const labels = points.map((p) =>
    new Date(p.recordedAt).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })
  );
  const pointColors = points.map((p) => STATUS_POINT_COLORS[p.status]);

  const datasets =
    type === 'bloodPressure'
      ? [
          { label: 'Systolic', data: points.map((p) => p.systolic), borderColor: CHART_COLORS[1], pointBackgroundColor: pointColors, pointRadius: 5, tension: 0.2 },
          { label: 'Diastolic', data: points.map((p) => p.diastolic), borderColor: CHART_COLORS[0], pointBackgroundColor: pointColors, pointRadius: 5, tension: 0.2 },
        ]
      : [
          { label: `${VITAL_TYPES[type].label} (${VITAL_TYPES[type].unit})`, data: points.map((p) => p.value), borderColor: CHART_COLORS[0], pointBackgroundColor: pointColors, pointRadius: 5, tension: 0.2 },
        ];

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    interaction: { mode: 'index', intersect: false },
    scales: { y: { title: { display: true, text: VITAL_TYPES[type].unit } } },
    plugins: {
      tooltip: { callbacks: { afterBody: (items) => `Status: ${points[items[0].dataIndex].status}` } },
    },
  };

  const last = points[points.length - 1];
  const summary = last
    ? `Latest: ${type === 'bloodPressure' ? `${last.systolic}/${last.diastolic}` : last.value} ${VITAL_TYPES[type].unit} (${last.status}).`
    : '';

  return (
    <div style={{ height: 320 }} role="img" aria-label={`Line chart of ${points.length} ${VITAL_TYPES[type].label.toLowerCase()} readings. ${summary}`}>
      <Line data={{ labels, datasets }} options={options} />
    </div>
  );
}

export default VitalChart;
