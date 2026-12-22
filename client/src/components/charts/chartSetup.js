// Chart.js needs each chart part to be registered once before use.
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  LineElement,
  PointElement,
  ArcElement,
  Tooltip,
  Legend,
  Filler,
} from 'chart.js';

ChartJS.register(CategoryScale, LinearScale, BarElement, LineElement, PointElement, ArcElement, Tooltip, Legend, Filler);

// The app's colour theme for charts
export const CHART_COLORS = ['#0b7a75', '#e4572e', '#3a86ff', '#f4a259', '#8e6c8a', '#5c946e', '#d1495b', '#00798c', '#6c757d'];
