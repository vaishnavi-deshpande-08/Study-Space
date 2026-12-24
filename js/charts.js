/* Chart.js Visualization Manager — Pastel Theme-Aware, Leak-Free */
import Chart from 'chart.js/auto';

const chartRegistry = new Map();

export function destroyChart(canvasId) {
  const existing = chartRegistry.get(canvasId);
  if (existing) {
    existing.destroy();
    chartRegistry.delete(canvasId);
  }
}

export function destroyAllCharts() {
  chartRegistry.forEach((chart) => chart.destroy());
  chartRegistry.clear();
}

function themePalette() {
  const styles = getComputedStyle(document.documentElement);
  return {
    text: styles.getPropertyValue('--text-secondary').trim() || '#5c564f',
    muted: styles.getPropertyValue('--text-muted').trim() || '#787169',
    grid: styles.getPropertyValue('--border-subtle').trim() || 'rgba(45,42,38,0.08)',
    surface: styles.getPropertyValue('--bg-surface').trim() || '#ffffff',
    accent: styles.getPropertyValue('--accent').trim() || '#7b61a6',
    pastel: [
      '#A98CD1', // lavender
      '#D494A8', // dusty pink
      '#7FAFD1', // pastel blue
      '#88AB82', // sage
      '#DCA27E', // peach
      '#D4B86A', // warm cream gold
      '#8C9AD6', // periwinkle
      '#B88989'  // clay rose
    ]
  };
}

function createOrReplace(canvasId, config) {
  const canvas = document.getElementById(canvasId);
  if (!canvas) return null;
  destroyChart(canvasId);
  const instance = new Chart(canvas.getContext('2d'), config);
  chartRegistry.set(canvasId, instance);
  return instance;
}

export function renderBarChart(canvasId, { labels, values, label = 'Study hours', colors = null, yUnit = 'h' }) {
  const pal = themePalette();
  return createOrReplace(canvasId, {
    type: 'bar',
    data: {
      labels,
      datasets: [{
        label,
        data: values,
        backgroundColor: colors || pal.accent,
        borderRadius: 6,
        borderSkipped: false,
        maxBarThickness: 34
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: pal.surface,
          titleColor: pal.text,
          bodyColor: pal.text,
          borderColor: pal.grid,
          borderWidth: 1,
          padding: 10,
          callbacks: {
            label: (ctx) => `${ctx.dataset.label}: ${Number(ctx.parsed.y).toFixed(yUnit === 'h' ? 2 : 0)}${yUnit}`
          }
        }
      },
      scales: {
        x: {
          grid: { display: false },
          ticks: { color: pal.muted, font: { family: 'DM Sans', size: 12 } }
        },
        y: {
          beginAtZero: true,
          suggestedMax: yUnit === 'h' ? 2 : 4,
          grid: { color: pal.grid },
          ticks: {
            color: pal.muted,
            font: { family: 'JetBrains Mono', size: 11 },
            callback: (v) => `${v}${yUnit}`
          }
        }
      }
    }
  });
}

export function renderLineChart(canvasId, { labels, values, label = 'Study hours', yUnit = 'h' }) {
  const pal = themePalette();
  return createOrReplace(canvasId, {
    type: 'line',
    data: {
      labels,
      datasets: [{
        label,
        data: values,
        borderColor: pal.accent,
        backgroundColor: `${pal.accent}24`,
        borderWidth: 1.9,
        fill: true,
        tension: 0.28,
        pointRadius: labels.length > 16 ? 2 : 4,
        pointHoverRadius: 6,
        pointBackgroundColor: pal.surface,
        pointBorderColor: pal.accent,
        pointBorderWidth: 2
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: pal.surface,
          titleColor: pal.text,
          bodyColor: pal.text,
          borderColor: pal.grid,
          borderWidth: 1,
          padding: 10,
          callbacks: {
            label: (ctx) => `${ctx.dataset.label}: ${Number(ctx.parsed.y).toFixed(yUnit === 'h' ? 2 : 0)}${yUnit}`
          }
        }
      },
      scales: {
        x: {
          grid: { display: false },
          ticks: {
            color: pal.muted,
            maxTicksLimit: 10,
            font: { family: 'DM Sans', size: 11.5 }
          }
        },
        y: {
          beginAtZero: true,
          suggestedMax: yUnit === 'h' ? 2 : 4,
          grid: { color: pal.grid },
          ticks: {
            color: pal.muted,
            font: { family: 'JetBrains Mono', size: 11 },
            callback: (v) => `${v}${yUnit}`
          }
        }
      }
    }
  });
}

export function renderDoughnutChart(canvasId, { labels, values, colors = null, emptyLabel = 'No data yet', unit = 'h' }) {
  const pal = themePalette();
  const total = values.reduce((a, b) => a + b, 0);
  const hasData = total > 0;

  return createOrReplace(canvasId, {
    type: 'doughnut',
    data: {
      labels: hasData ? labels : [emptyLabel],
      datasets: [{
        data: hasData ? values : [1],
        backgroundColor: hasData ? (colors || pal.pastel) : [pal.grid],
        borderColor: pal.surface,
        borderWidth: 2,
        hoverOffset: hasData ? 6 : 0
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: '66%',
      plugins: {
        legend: {
          position: 'bottom',
          labels: {
            color: pal.text,
            padding: 12,
            usePointStyle: true,
            pointStyleWidth: 10,
            font: { family: 'DM Sans', size: 12 }
          }
        },
        tooltip: {
          enabled: hasData,
          backgroundColor: pal.surface,
          titleColor: pal.text,
          bodyColor: pal.text,
          borderColor: pal.grid,
          borderWidth: 1,
          callbacks: {
            label: (ctx) => `${ctx.label}: ${Number(ctx.parsed).toFixed(unit === 'h' ? 2 : 0)}${unit}`
          }
        }
      }
    }
  });
}

export function renderComparisonBarChart(canvasId, { labels, datasets }) {
  const pal = themePalette();
  return createOrReplace(canvasId, {
    type: 'bar',
    data: { labels, datasets },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: 'bottom',
          labels: { color: pal.text, usePointStyle: true, font: { family: 'DM Sans', size: 12 } }
        },
        tooltip: {
          backgroundColor: pal.surface,
          titleColor: pal.text,
          bodyColor: pal.text,
          borderColor: pal.grid,
          borderWidth: 1
        }
      },
      scales: {
        x: { grid: { display: false }, ticks: { color: pal.muted, font: { family: 'DM Sans', size: 12 } } },
        y: { beginAtZero: true, grid: { color: pal.grid }, ticks: { color: pal.muted, precision: 0, font: { family: 'JetBrains Mono', size: 11 } } }
      }
    }
  });
}
