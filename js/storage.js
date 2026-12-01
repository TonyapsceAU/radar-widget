import { getProfileKey, getSelectableProfiles } from './profiles.js';

// 狀態結構變更時更新版本，避免舊格式被誤當成目前設定讀取。
const STORAGE_KEY = 'radar_widget_state_v4';

// 載入後只接受仍存在於 JSON 定義中的選項，其他欄位保留預設值。
export function loadSavedState(defaultState, data) {
  // 複製預設陣列與物件，後續修改狀態時不會改到預設資料。
  const nextState = {
    activeProfiles: defaultState.activeProfiles.map((profile) => ({ ...profile })),
    enabledMetrics: [...defaultState.enabledMetrics],
    selectedMetricId: null,
    showAllSubMetrics: false
  };

  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return nextState;

    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return nextState;

    if (Array.isArray(parsed.activeProfiles)) {
      // 檢查體系、分支與階位組合是否有效，並移除重複項目。
      const validKeys = new Set(getSelectableProfiles(data).map((profile) => profile.key));
      const activeProfiles = [];
      parsed.activeProfiles.forEach((profile) => {
        if (!profile || typeof profile.factionId !== 'string' ||
          typeof profile.branchId !== 'string' || typeof profile.classId !== 'string') return;
        const key = getProfileKey(profile.factionId, profile.branchId, profile.classId);
        if (validKeys.has(key) && !activeProfiles.some((item) =>
          getProfileKey(item.factionId, item.branchId, item.classId) === key)) {
          activeProfiles.push({
            factionId: profile.factionId,
            branchId: profile.branchId,
            classId: profile.classId
          });
        }
      });
      if (activeProfiles.length > 0) {
        nextState.activeProfiles = activeProfiles.slice(0, data.systemConfig.limits.maxSelectedProfiles);
      }
    }

    if (Array.isArray(parsed.enabledMetrics)) {
      // 忽略資料檔已刪除的指標，且至少保留設定要求的指標數。
      const metricIds = new Set(data.metrics.map((metric) => metric.id));
      const enabledMetrics = [...new Set(parsed.enabledMetrics)]
        .filter((metricId) => metricIds.has(metricId));
      if (enabledMetrics.length >= data.systemConfig.limits.minActiveMetrics) {
        nextState.enabledMetrics = enabledMetrics;
      }
    }

    // 只有在該主指標仍啟用時，才恢復子指標下鑽檢視。
    if (data.metrics.some((metric) =>
      metric.id === parsed.selectedMetricId && nextState.enabledMetrics.includes(metric.id))) {
      nextState.selectedMetricId = parsed.selectedMetricId;
    }
    nextState.showAllSubMetrics = parsed.showAllSubMetrics === true;
  } catch (error) {
    console.warn('Unable to restore saved radar settings; using defaults.', error);
  }
  return nextState;
}

export function saveUserState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (error) {
    console.warn('Unable to save radar settings in this browser.', error);
  }
}
