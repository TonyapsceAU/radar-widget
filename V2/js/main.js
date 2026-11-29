import { ALL_METRICS, SYSTEM_PROFILES } from './profiles.js';
import { loadSavedState, saveUserState } from './storage.js';
import { initRadarChart, updateRadarChart } from './radarChart.js';
import { renderControls, renderTacticalBanner } from './controls.js';

// 預設顯示狀態：初次開啟或無有效儲存資料時使用。
const DEFAULT_STATE = {
  activeSystems: ["女性高階魔法", "血族 (吸血鬼)"],
  enabledMetrics: ALL_METRICS.map(() => true)
};

// 啟動時從 localStorage 載入設定；找不到時套用上述預設值。
let state = loadSavedState(DEFAULT_STATE);

// 集中處理每次雷達圖狀態變更：先保存，再更新圖表與控制介面。
function handleStateChange() {
  saveUserState(state);
  updateRadarChart(state);
  renderControls(state, controlHandlers);
}

// 將使用者操作轉換成 state 的變更。
const controlHandlers = {
  onToggleSystem(sysName) {
    // 系統只允許三個；若已選取且不是最後一個，則移除該系統。
    const isSelected = state.activeSystems.includes(sysName);
    if (isSelected) {
      if (state.activeSystems.length > 1) {
        state.activeSystems = state.activeSystems.filter((s) => s !== sysName);
      }
    // 尚未選取且少於三個時直接加入。
    } else if (state.activeSystems.length < 3) {
      state.activeSystems.push(sysName);
    // 選滿三個時，以「先進先出」方式移除最早選取的系統並加入新系統。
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

// 顯示圖表初始化失敗的使用者友善提示。
function showErrorFallback(zoneId, err) {
  console.error(`Render error in ${zoneId}:`, err);
  const container = document.getElementById(zoneId);
  if (!container) return;
  container.innerHTML = '<div style="padding:16px;text-align:center;">無法載入圖表，請重新整理頁面。</div>';
}

// 等待 Chart.js 載入完成；最多嘗試一百次，避免頁面無限等待。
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