import { createDefaultState, loadRadarData } from './profiles.js';
import { loadSavedState, saveUserState } from './storage.js';
import { initRadarChart, updateRadarChart } from './radarChart.js';
import { renderChartNavigation, renderControls, renderTacticalBanner } from './controls.js';

// 將資料或圖表初始化錯誤顯示在圖表區，同時保留錯誤記錄供除錯。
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
        // 控制項事件交由處理器修改狀態，再透過共用流程同步整個介面。
        const handlers = {
          onChangeProfile(index, profile) {
            const duplicate = state.activeProfiles.some((active, activeIndex) =>
              activeIndex !== index &&
              active.factionId === profile.factionId &&
              active.branchId === profile.branchId &&
              active.classId === profile.classId);
            if (duplicate) {
              const notice = document.getElementById('profileNotice');
              if (notice) notice.textContent = '這組體系、分支與階位已在其他比較卡片中。';
              renderControls(data, state, handlers);
              return;
            }
            const notice = document.getElementById('profileNotice');
            if (notice) notice.textContent = '';
            state.activeProfiles[index] = profile;
            handleStateChange();
          },
          onAddProfile(profile) {
            if (state.activeProfiles.length >= data.systemConfig.limits.maxSelectedProfiles) return;
            state.activeProfiles.push({
              factionId: profile.factionId,
              branchId: profile.branchId,
              classId: profile.classId
            });
            handleStateChange();
          },
          onRemoveProfile(index) {
            state.activeProfiles.splice(index, 1);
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

        // 一次更新儲存狀態、圖表、選項按鈕與下鑽導覽。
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

  // Chart.js 由外部載入；短暫輪詢，超時則顯示明確錯誤。
  if (tries <= 0) {
    showErrorFallback('圖表函式庫載入失敗，請檢查網路後重新整理頁面。', new Error('Chart.js failed to load'));
    return;
  }
  setTimeout(() => waitForChart(data, state, tries - 1), 30);
}

// 先載入 JSON 並驗證儲存狀態，再等待圖表函式庫完成初始化。
loadRadarData()
  .then((data) => {
    const defaults = createDefaultState(data);
    const state = loadSavedState(defaults, data);
    waitForChart(data, state);
  })
  .catch((error) => showErrorFallback('無法載入雷達資料，請確認 data 資料夾內的 JSON 檔案。', error));
