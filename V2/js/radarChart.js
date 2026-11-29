import { ALL_METRICS, SYSTEM_PROFILES } from './profiles.js';

let radarChart = null;

// 從 CSS 自訂屬性取得字型與圖表配色，讓圖表外觀跟隨主題。
function getChartTokens() {
  const cs = getComputedStyle(document.documentElement);
  return {
    fontFamily: cs.getPropertyValue('--ff-sans').trim() || "'Google Sans Flex', sans-serif",
    textColor: cs.getPropertyValue('--on-surface').trim() || '#000000',
    deEmphasisColor: cs.getPropertyValue('--on-surface-variant').trim() || 'rgba(0,0,0,0.62)',
    gridColor: cs.getPropertyValue('--stroke-default').trim() || 'rgba(0,0,0,0.08)',
    surfaceColor: cs.getPropertyValue('--surface-bright').trim() || '#ffffff',
    series: [
      cs.getPropertyValue('--chart-1').trim() || '#2575fc',
      cs.getPropertyValue('--chart-2').trim() || '#5b6e9e',
      cs.getPropertyValue('--chart-3').trim() || '#228a49',
      cs.getPropertyValue('--chart-4').trim() || '#62991b',
      cs.getPropertyValue('--chart-5').trim() || '#1e564d',
      cs.getPropertyValue('--chart-6').trim() || '#526a45',
      cs.getPropertyValue('--chart-7').trim() || '#2780c4',
      cs.getPropertyValue('--chart-8').trim() || '#997112',
      cs.getPropertyValue('--chart-9').trim() || '#705ec2',
      cs.getPropertyValue('--chart-10').trim() || '#c84288'
    ],
    alpha(c, a) {
      if (typeof c !== 'string') return 'transparent';
      c = c.trim();
      if (c.charAt(0) === '#') {
        let h = c.slice(1);
        if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
        return `rgba(${parseInt(h.slice(0, 2), 16)}, ${parseInt(h.slice(2, 4), 16)}, ${parseInt(h.slice(4, 6), 16)}, ${a})`;
      }
      if (c.slice(0, 3) === 'rgb') {
        const p = c.slice(c.indexOf('(') + 1, c.indexOf(')')).split(',');
        return `rgba(${(p[0] || '0').trim()}, ${(p[1] || '0').trim()}, ${(p[2] || '0').trim()}, ${a})`;
      }
      return c;
    }
  };
}

function buildChartData(state) {
  const tokens = getChartTokens();
  // labels 與各資料集的數值都必須依相同順序篩選，否則指標名稱會對錯分數。
  const labels = ALL_METRICS.filter((_, idx) => state.enabledMetrics[idx]);

  const datasets = state.activeSystems.map((sysName) => {
    const sys = SYSTEM_PROFILES[sysName];
    const color = tokens.series[sys.colorIndex % tokens.series.length];
    const data = sys.scores.filter((_, idx) => state.enabledMetrics[idx]);

    return {
      label: sysName,
      data,
      borderColor: color,
      backgroundColor: tokens.alpha(color, 0.2),
      borderWidth: 2,
      pointBackgroundColor: tokens.surfaceColor,
      pointBorderColor: color,
      pointBorderWidth: 2,
      pointRadius: 4,
      pointHoverRadius: 6,
      pointHoverBorderWidth: 2
    };
  });

  return { labels, datasets };
}

function enableChartKeyboardA11y(chart) {
  const cv = chart && chart.canvas;
  if (!cv || cv.dataset.chartKeyBound) return;
  // 設定 canvas 可由鍵盤聚焦，並標示其為互動式圖表。
  cv.dataset.chartKeyBound = '1';
  cv.setAttribute('tabindex', '0');
  cv.setAttribute('role', 'application');
  cv.setAttribute('aria-roledescription', 'interactive chart');

  let live = document.getElementById('radar-chart-live');
  if (!live) {
    // 建立螢幕閱讀器專用的即時訊息區，不會在畫面上占用版面。
    live = document.createElement('div');
    live.id = 'radar-chart-live';
    live.setAttribute('role', 'status');
    live.setAttribute('aria-live', 'polite');
    live.setAttribute('aria-atomic', 'true');
    live.style.cssText = 'position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0;';
    document.body.appendChild(live);
  }

  let idx = -1;
  cv.addEventListener('keydown', (e) => {
    if (e.defaultPrevented) return;
    if (!['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp', 'Home', 'End', 'Escape'].includes(e.key)) return;

    if (e.key === 'Escape') {
      // Escape 清除目前選取與提示框。
      idx = -1;
      chart.setActiveElements([]);
      if (chart.tooltip) chart.tooltip.setActiveElements([], { x: 0, y: 0 });
      chart.update('none');
      return;
    }

    const dsList = chart.data.datasets || [];
    const visDs = dsList.map((_, d) => d).filter((d) => chart.isDatasetVisible(d) && (dsList[d].data || []).length);
    if (!visDs.length) return;

    const steps = [];
    const len = Math.max(...visDs.map((d) => dsList[d].data.length));
    for (let i = 0; i < len; i++) {
      // 每個步驟包含指定指標軸上的所有可見資料集。
      steps.push(visDs.filter((d) => dsList[d].data[i] != null).map((d) => ({ datasetIndex: d, index: i })));
    }

    if (!steps.length) return;
    e.preventDefault();

    // 方向鍵循環移動，Home／End 跳至首尾指標。
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') idx = (idx + 1) % steps.length;
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') idx = idx <= 0 ? steps.length - 1 : idx - 1;
    else if (e.key === 'Home') idx = 0;
    else if (e.key === 'End') idx = steps.length - 1;

    const active = steps[idx];
    const meta = chart.getDatasetMeta(active[0].datasetIndex);
    const el = meta && meta.data && meta.data[active[0].index];
    const pos = el && el.tooltipPosition ? el.tooltipPosition() : { x: 0, y: 0 };

    chart.setActiveElements(active);
    if (chart.tooltip) chart.tooltip.setActiveElements(active, pos);
    chart.update('none');

    const tt = chart.tooltip;
    const msg = (tt && tt.body && tt.body.length)
      ? ((tt.title || []).join(' ') ? (tt.title.join(' ') + ': ') : '') + tt.body.map((b) => (b.lines || []).join(' ')).join('; ')
      : active.map((a) => `${dsList[a.datasetIndex].label || 'Value'}: ${JSON.stringify(dsList[a.datasetIndex].data[a.index])}`).join(', ');
    live.replaceChildren(document.createTextNode(`${msg} (${idx + 1} of ${steps.length})`));
  });
}

export function renderLegend(activeSystems) {
  const legendContainer = document.getElementById('radarLegend');
  if (!legendContainer) return;
  const tokens = getChartTokens();
  legendContainer.replaceChildren();

  activeSystems.forEach((sysName) => {
    const sys = SYSTEM_PROFILES[sysName];
    const color = tokens.series[sys.colorIndex % tokens.series.length];

    const item = document.createElement('div');
    item.className = 'lumi-legend-item';

    const dot = document.createElement('span');
    dot.className = 'lumi-legend-dot';
    dot.style.backgroundColor = color;

    const label = document.createElement('span');
    label.className = 'lumi-legend-label';
    label.textContent = sysName;

    item.append(dot, label);
    legendContainer.appendChild(item);
  });
}

export function initRadarChart(state, onNodeHover) {
  const tokens = getChartTokens();
  Chart.defaults.font.family = tokens.fontFamily;
  Chart.defaults.color = tokens.deEmphasisColor;
  Chart.defaults.animation.duration = 200;

  const canvas = document.getElementById('radarCanvas');
  const ctx = canvas.getContext('2d');
  const data = buildChartData(state);

  radarChart = new Chart(ctx, {
    type: 'radar',
    data,
    options: {
      responsive: true,
      maintainAspectRatio: false,
      layout: {
        padding: { top: 16, right: 16, bottom: 16, left: 16 }
      },
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: tokens.surfaceColor,
          titleColor: tokens.textColor,
          bodyColor: tokens.deEmphasisColor,
          borderColor: tokens.gridColor,
          borderWidth: 1,
          cornerRadius: 8,
          padding: 10,
          callbacks: {
            label(context) {
              return ` ${context.dataset.label}: ${context.raw} / 10`;
            }
          }
        }
      },
      scales: {
        r: {
          min: 0,
          max: 10,
          beginAtZero: true,
          ticks: {
            stepSize: 2,
            display: false
          },
          grid: {
            color: tokens.gridColor
          },
          angleLines: {
            color: tokens.gridColor
          },
          pointLabels: {
            font: {
              family: tokens.fontFamily,
              size: 12,
              weight: '400'
            },
            color: tokens.textColor
          }
        }
      },
      onHover(_, activeElements) {
        if (!activeElements || activeElements.length === 0 || typeof onNodeHover !== 'function') return;
        const el = activeElements[0];
        const sysName = radarChart.data.datasets[el.datasetIndex].label;
        const metricName = radarChart.data.labels[el.index];
        const score = radarChart.data.datasets[el.datasetIndex].data[el.index];
        onNodeHover({ sysName, metricName, score });
      }
    }
  });

  enableChartKeyboardA11y(radarChart);
  renderLegend(state.activeSystems);
}

export function updateRadarChart(state) {
  if (!radarChart) return;
  const tokens = getChartTokens();
  const data = buildChartData(state);

  radarChart.data.labels = data.labels;
  radarChart.data.datasets = data.datasets;
  radarChart.options.plugins.tooltip.backgroundColor = tokens.surfaceColor;
  radarChart.options.plugins.tooltip.titleColor = tokens.textColor;
  radarChart.options.plugins.tooltip.bodyColor = tokens.deEmphasisColor;
  radarChart.options.plugins.tooltip.borderColor = tokens.gridColor;
  radarChart.options.scales.r.grid.color = tokens.gridColor;
  radarChart.options.scales.r.angleLines.color = tokens.gridColor;
  radarChart.options.scales.r.pointLabels.color = tokens.textColor;

  radarChart.update();
  renderLegend(state.activeSystems);
}