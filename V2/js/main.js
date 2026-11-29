import { createDefaultState, loadRadarData } from './profiles.js';
import { loadSavedState, saveUserState } from './storage.js';
import { initRadarChart, updateRadarChart } from './radarChart.js';
import { renderChartNavigation, renderControls, renderTacticalBanner } from './controls.js';

function showErrorFallback(message, error) {
  console.error(message, error);
  const container = document.getElementById('chart-zone');
  if (!container) return;
  const notice = document.createElement('div');
  notice.style.cssText = 'padding:16px;text-align:center;';
  notice.textContent = message;
  container.replaceChildren(notice);
}

function waitForChart(data, state, tries = 100) {
  if (typeof window.Chart !== 'undefined') {
    Promise.resolve()
      .then(() => document.fonts.ready)
      .then(() => {
        const handlers = {
          onToggleFaction(factionId) {
            const isSelected = state.activeFactions.includes(factionId);
            if (isSelected) {
              if (state.activeFactions.length > 1) {
                state.activeFactions = state.activeFactions.filter((id) => id !== factionId);
              }
            } else {
              const maxSelected = data.systemConfig.limits.maxSelectedFactions;
              if (state.activeFactions.length >= maxSelected) state.activeFactions.shift();
              state.activeFactions.push(factionId);
            }
            handleStateChange();
          },
          onSelectClass(factionId, variantId) {
            state.activeClasses[factionId] = variantId;
            handleStateChange();
          },
          onToggleMetric(metricId) {
            const isEnabled = state.enabledMetrics.includes(metricId);
            state.enabledMetrics = isEnabled
              ? state.enabledMetrics.filter((id) => id !== metricId)
              : [...state.enabledMetrics, metricId];
            if (!state.enabledMetrics.includes(state.selectedMetricId)) {
              state.selectedMetricId = null;
            }
            handleStateChange();
          },
          onSelectMetric(metricId) {
            state.selectedMetricId = metricId;
            handleStateChange();
          }
        };

        function handleStateChange() {
          saveUserState(state);
          updateRadarChart(data, state);
          renderControls(data, state, handlers);
          renderChartNavigation(data, state, () => {
            state.selectedMetricId = null;
            handleStateChange();
          });
        }

        initRadarChart(data, state, renderTacticalBanner, handlers.onSelectMetric);
        renderControls(data, state, handlers);
        renderChartNavigation(data, state, () => {
          state.selectedMetricId = null;
          handleStateChange();
        });
      })
      .catch((error) => showErrorFallback('無法初始化雷達圖，請重新整理頁面。', error));
    return;
  }

  if (tries <= 0) {
    showErrorFallback('圖表函式庫載入失敗，請檢查網路後重新整理頁面。', new Error('Chart.js failed to load'));
    return;
  }
  setTimeout(() => waitForChart(data, state, tries - 1), 30);
}

loadRadarData()
  .then((data) => {
    const defaults = createDefaultState(data);
    const state = loadSavedState(defaults, data);
    waitForChart(data, state);
  })
  .catch((error) => showErrorFallback('無法載入雷達資料，請確認 data 資料夾內的 JSON 檔案。', error));
