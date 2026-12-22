import { Doughnut } from 'react-chartjs-2';
import { CHART_COLORS } from './chartSetup';

// Doughnut chart: how active minutes are split between activity types
function ActivityBreakdownChart({ byActivity }) {
  const data = {
    labels: byActivity.map((a) => a.activityType),
    datasets: [
      {
        data: byActivity.map((a) => a.minutes),
        backgroundColor: byActivity.map((_, i) => CHART_COLORS[i % CHART_COLORS.length]),
        borderWidth: 2,
      },
    ],
  };

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { position: 'bottom' },
      tooltip: { callbacks: { label: (ctx) => `${ctx.label}: ${ctx.parsed} min` } },
    },
  };

  const summary = byActivity.map((a) => `${a.activityType} ${a.minutes} minutes`).join(', ');

  return (
    <div style={{ height: 300 }} role="img" aria-label={`Doughnut chart of active minutes by activity: ${summary}.`}>
      <Doughnut data={data} options={options} />
    </div>
  );
}

export default ActivityBreakdownChart;
