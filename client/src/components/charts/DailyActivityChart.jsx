import { Bar } from 'react-chartjs-2';
import { CHART_COLORS } from './chartSetup';
import { formatShortDate } from '../../utils/format';

// Bar chart: calories burned per day, with active minutes as a second set of bars
function DailyActivityChart({ daily }) {
  const totalCalories = daily.reduce((sum, d) => sum + d.calories, 0);

  const data = {
    labels: daily.map((d) => formatShortDate(d.date)),
    datasets: [
      {
        label: 'Calories (kcal)',
        data: daily.map((d) => d.calories),
        backgroundColor: CHART_COLORS[0],
        yAxisID: 'calories',
        borderRadius: 4,
      },
      {
        label: 'Active minutes',
        data: daily.map((d) => d.minutes),
        backgroundColor: CHART_COLORS[1],
        yAxisID: 'minutes',
        borderRadius: 4,
      },
    ],
  };

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    interaction: { mode: 'index', intersect: false },
    scales: {
      calories: { type: 'linear', position: 'left', beginAtZero: true, title: { display: true, text: 'kcal' } },
      minutes: {
        type: 'linear',
        position: 'right',
        beginAtZero: true,
        grid: { drawOnChartArea: false },
        title: { display: true, text: 'minutes' },
      },
    },
  };

  return (
    // role="img" + aria-label gives screen-reader users a summary; the table view has the full data
    <div style={{ height: 300 }} role="img" aria-label={`Bar chart of daily calories and active minutes. Total ${totalCalories} kcal over ${daily.length} days.`}>
      <Bar data={data} options={options} />
    </div>
  );
}

export default DailyActivityChart;
