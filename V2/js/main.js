import { ALL_METRICS, SYSTEM_PROFILES } from './profiles.js';
import { loadSavedState, saveUserState } from './storage.js';
import { initRadarChart, updateRadarChart } from './radarChart.js';
import { renderControls, renderTacticalBanner } from './controls.js';

const DEFAULT_STATE = {
  activeSystems: ["女性高階魔法", "血族 (吸血鬼)"],
  enabledMetrics: ALL_METRICS.map(() => true)
};

let state = loadSavedState(DEFAULT_STATE);

function handleStateChange() {
  saveUserState(state);
  updateRadarChart(state);
  renderControls(state, controlHandlers);
}

const controlHandlers = {
  onToggleSystem(sysName) {
    const isSelected = state.activeSystems.includes(sysName);
    if (isSelected) {
      if (state.activeSystems.length > 1) {
        state.activeSystems = state.activeSystems.filter((s) => s !== sysName);
      }
    } else if (state.activeSystems.length < 3) {
      state.activeSystems.push(sysName);
    } else {
      state.activeSystems.shift();
      state.activeSystems.push(sysName);
    }
    handleStateChange();
  },
  onToggleMetric(idx) {
    state.enabledMetrics[idx] = !state.enabledMetrics[idx];
    handleStateChange();
  }
};

function showErrorFallback(zoneId, err) {
  console.error(`Render error in ${zoneId}:`, err);
  const container = document.getElementById(zoneId);
  if (!container) return;
  container.innerHTML = '<div style="padding:16px;text-align:center;">無法載入圖表，請重新整理頁面。</div>';
}

function waitForChart(tries = 100) {
  if (typeof window.Chart !== 'undefined') {
    Promise.resolve()
      .then(() => document.fonts.ready)
      .then(() => {
        initRadarChart(state, renderTacticalBanner);
        renderControls(state, controlHandlers);
      })
      .catch((err) => showErrorFallback('chart-zone', err));
    return;
  }
  if (tries <= 0) {
    showErrorFallback('chart-zone', new Error('Chart failed to load'));
    return;
  }
  setTimeout(() => waitForChart(tries - 1), 30);
}

waitForChart();