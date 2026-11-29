import { calculateMetricScore, getVariantName } from './profiles.js';

let radarChart = null;
let radarData = null;
let currentState = null;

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
    alpha(color, opacity) {
      if (typeof color !== 'string') return 'transparent';
      color = color.trim();
      if (color.charAt(0) === '#') {
        let hex = color.slice(1);
        if (hex.length === 3) hex = hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2];
        return `rgba(${parseInt(hex.slice(0, 2), 16)}, ${parseInt(hex.slice(2, 4), 16)}, ${parseInt(hex.slice(4, 6), 16)}, ${opacity})`;
      }
      if (color.slice(0, 3) === 'rgb') {
        const parts = color.slice(color.indexOf('(') + 1, color.indexOf(')')).split(',');
        return `rgba(${(parts[0] || '0').trim()}, ${(parts[1] || '0').trim()}, ${(parts[2] || '0').trim()}, ${opacity})`;
      }
      return color;
    }
  };
}

function getVisibleMetrics(data, state) {
  const selectedMetric = data.metrics.find((metric) => metric.id === state.selectedMetricId);
  return selectedMetric
    ? selectedMetric.subMetrics
    : data.metrics.filter((metric) => state.enabledMetrics.includes(metric.id));
}

function getScore(data, faction, variantId, metric, subMetric) {
  const classScores = faction.scores.classes[variantId];
  const metricScore = classScores && classScores[metric.id];
  if (!metricScore) return null;
  if (subMetric) {
    const value = metricScore.subMetrics && metricScore.subMetrics[subMetric.id];
    return Number.isFinite(value) ? value : null;
  }
  return calculateMetricScore(data, metricScore, metric);
}

function buildChartData(data, state) {
  const tokens = getChartTokens();
  const metrics = getVisibleMetrics(data, state);
  const datasets = state.activeFactions.map((factionId) => {
    const faction = data.factions.find((item) => item.definition.id === factionId);
    if (!faction) return null;
    const variantId = state.activeClasses[factionId];
    const variantName = getVariantName(faction, variantId);
    const colorIndex = faction.definition.colorIndex || 0;
    const color = tokens.series[colorIndex % tokens.series.length];
    const chartData = metrics.map((metric) => {
      const parentMetric = state.selectedMetricId
        ? data.metrics.find((item) => item.id === state.selectedMetricId)
        : null;
      return getScore(data, faction, variantId, parentMetric || metric, parentMetric ? metric : null);
    });

    return {
      label: `${faction.definition.name} · ${variantName}`,
      data: chartData,
      borderColor: color,
      backgroundColor: tokens.alpha(color, 0.2),
      borderWidth: 2,
      pointBackgroundColor: tokens.surfaceColor,
      pointBorderColor: color,
      pointBorderWidth: 2,
      pointRadius: 4,
      pointHoverRadius: 6,
      pointHoverBorderWidth: 2,
      _factionId: factionId,
      _variantId: variantId
    };
  }).filter(Boolean);

  return { labels: metrics.map((metric) => metric.name), datasets, metrics };
}

function getNodeInfo(dataset, metric, score) {
  const faction = radarData.factions.find((item) => item.definition.id === dataset._factionId);
  const variantName = getVariantName(faction, dataset._variantId);
  const parentMetric = currentState.selectedMetricId
    ? radarData.metrics.find((item) => item.id === currentState.selectedMetricId)
    : null;
  const subMetric = parentMetric ? metric : null;
  const description = subMetric ? subMetric.desc : metric.desc;

  return {
    factionName: faction.definition.name,
    variantName,
    metricName: subMetric ? `${parentMetric.name} · ${subMetric.name}` : metric.name,
    score,
    description
  };
}

function enableChartKeyboardA11y(chart, onMetricSelect) {
  const canvas = chart && chart.canvas;
  if (!canvas || canvas.dataset.chartKeyBound) return;
  canvas.dataset.chartKeyBound = '1';
  canvas.setAttribute('tabindex', '0');
  canvas.setAttribute('role', 'application');
  canvas.setAttribute('aria-roledescription', 'interactive chart');

  let live = document.getElementById('radar-chart-live');
  if (!live) {
    live = document.createElement('div');
    live.id = 'radar-chart-live';
    live.setAttribute('role', 'status');
    live.setAttribute('aria-live', 'polite');
    live.setAttribute('aria-atomic', 'true');
    live.style.cssText = 'position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0;';
    document.body.appendChild(live);
  }

  let index = -1;
  canvas.addEventListener('keydown', (event) => {
    if (event.defaultPrevented) return;

    if (event.key === 'Enter' || event.key === ' ') {
      if (index >= 0 && !currentState.selectedMetricId) {
        const metric = getVisibleMetrics(radarData, currentState)[index];
        if (metric) {
          event.preventDefault();
          onMetricSelect(metric.id);
        }
      }
      return;
    }

    if (!['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp', 'Home', 'End', 'Escape'].includes(event.key)) return;
    if (event.key === 'Escape') {
      index = -1;
      chart.setActiveElements([]);
      if (chart.tooltip) chart.tooltip.setActiveElements([], { x: 0, y: 0 });
      chart.update('none');
      return;
    }

    const chartDatasets = chart.data.datasets || [];
    const visibleDatasets = chartDatasets
      .map((_, datasetIndex) => datasetIndex)
      .filter((datasetIndex) => chart.isDatasetVisible(datasetIndex) && (chartDatasets[datasetIndex].data || []).length);
    if (!visibleDatasets.length) return;

    const steps = [];
    const maxLength = Math.max(...visibleDatasets.map((datasetIndex) => chartDatasets[datasetIndex].data.length));
    for (let pointIndex = 0; pointIndex < maxLength; pointIndex++) {
      const active = visibleDatasets
        .filter((datasetIndex) => chartDatasets[datasetIndex].data[pointIndex] != null)
        .map((datasetIndex) => ({ datasetIndex, index: pointIndex }));
      if (active.length) steps.push(active);
    }
    if (!steps.length) return;
    event.preventDefault();

    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') index = (index + 1) % steps.length;
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') index = index <= 0 ? steps.length - 1 : index - 1;
    else if (event.key === 'Home') index = 0;
    else if (event.key === 'End') index = steps.length - 1;

    const active = steps[index];
    const meta = chart.getDatasetMeta(active[0].datasetIndex);
    const element = meta && meta.data && meta.data[active[0].index];
    const position = element && element.tooltipPosition ? element.tooltipPosition() : { x: 0, y: 0 };
    chart.setActiveElements(active);
    if (chart.tooltip) chart.tooltip.setActiveElements(active, position);
    chart.update('none');

    const tooltip = chart.tooltip;
    const message = (tooltip && tooltip.body && tooltip.body.length)
      ? ((tooltip.title || []).join(' ') ? `${tooltip.title.join(' ')}: ` : '') +
        tooltip.body.map((body) => (body.lines || []).join(' ')).join('; ')
      : active.map((item) =>
        `${chartDatasets[item.datasetIndex].label || 'Value'}: ${JSON.stringify(chartDatasets[item.datasetIndex].data[item.index])}`
      ).join(', ');
    live.replaceChildren(document.createTextNode(`${message} (${index + 1} of ${steps.length})`));
  });
}

export function renderLegend(data, state) {
  const legendContainer = document.getElementById('radarLegend');
  if (!legendContainer) return;
  const tokens = getChartTokens();
  legendContainer.replaceChildren();

  state.activeFactions.forEach((factionId) => {
    const faction = data.factions.find((item) => item.definition.id === factionId);
    if (!faction) return;
    const colorIndex = faction.definition.colorIndex || 0;
    const color = tokens.series[colorIndex % tokens.series.length];
    const item = document.createElement('div');
    item.className = 'lumi-legend-item';

    const dot = document.createElement('span');
    dot.className = 'lumi-legend-dot';
    dot.style.backgroundColor = color;

    const label = document.createElement('span');
    label.className = 'lumi-legend-label';
    label.textContent = `${faction.definition.name} · ${getVariantName(faction, state.activeClasses[factionId])}`;
    item.append(dot, label);
    legendContainer.appendChild(item);
  });
}

export function initRadarChart(data, state, onNodeHover, onMetricSelect) {
  radarData = data;
  currentState = state;
  const tokens = getChartTokens();
  const limits = data.systemConfig.limits;
  Chart.defaults.font.family = tokens.fontFamily;
  Chart.defaults.color = tokens.deEmphasisColor;
  Chart.defaults.animation.duration = 200;

  const canvas = document.getElementById('radarCanvas');
  const context = canvas.getContext('2d');
  const chartData = buildChartData(data, state);

  radarChart = new Chart(context, {
    type: 'radar',
    data: { labels: chartData.labels, datasets: chartData.datasets },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      layout: { padding: { top: 16, right: 16, bottom: 16, left: 16 } },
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
              return ` ${context.dataset.label}: ${context.raw ?? '—'} / ${limits.scoreMax}`;
            }
          }
        }
      },
      scales: {
        r: {
          min: limits.scoreMin,
          max: limits.scoreMax,
          beginAtZero: true,
          ticks: { stepSize: 2, display: false },
          grid: { color: tokens.gridColor },
          angleLines: { color: tokens.gridColor },
          pointLabels: {
            font: { family: tokens.fontFamily, size: 12, weight: '400' },
            color: tokens.textColor
          }
        }
      },
      onHover(_, activeElements) {
        if (!activeElements || activeElements.length === 0 || typeof onNodeHover !== 'function') return;
        const element = activeElements[0];
        const metric = getVisibleMetrics(radarData, currentState)[element.index];
        const dataset = radarChart.data.datasets[element.datasetIndex];
        if (metric) onNodeHover(getNodeInfo(dataset, metric, dataset.data[element.index]));
      },
      onClick(_, activeElements) {
        if (currentState.selectedMetricId || !activeElements || activeElements.length === 0) return;
        const metric = getVisibleMetrics(radarData, currentState)[activeElements[0].index];
        if (metric) onMetricSelect(metric.id);
      }
    }
  });

  enableChartKeyboardA11y(radarChart, onMetricSelect);
  renderLegend(data, state);
}

export function updateRadarChart(data, state) {
  if (!radarChart) return;
  radarData = data;
  currentState = state;
  const tokens = getChartTokens();
  const chartData = buildChartData(data, state);

  radarChart.data.labels = chartData.labels;
  radarChart.data.datasets = chartData.datasets;
  radarChart.options.plugins.tooltip.backgroundColor = tokens.surfaceColor;
  radarChart.options.plugins.tooltip.titleColor = tokens.textColor;
  radarChart.options.plugins.tooltip.bodyColor = tokens.deEmphasisColor;
  radarChart.options.plugins.tooltip.borderColor = tokens.gridColor;
  radarChart.options.scales.r.min = data.systemConfig.limits.scoreMin;
  radarChart.options.scales.r.max = data.systemConfig.limits.scoreMax;
  radarChart.options.scales.r.grid.color = tokens.gridColor;
  radarChart.options.scales.r.angleLines.color = tokens.gridColor;
  radarChart.options.scales.r.pointLabels.color = tokens.textColor;

  radarChart.update();
  renderLegend(data, state);
}
