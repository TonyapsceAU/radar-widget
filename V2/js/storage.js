import { ALL_METRICS, SYSTEM_PROFILES } from './profiles.js';

// 所有儀表板設定統一儲存在這個 localStorage 鍵值下。
const STORAGE_KEY = 'radar_widget_state_v1';

// 載入並驗證已儲存的設定，避免舊資料或損壞資料影響畫面。
export function loadSavedState(defaultState) {
  // 先複製預設值，再在需要時覆蓋有效欄位，避免直接修改預設物件。
  const nextState = {
    activeSystems: [...defaultState.activeSystems],
    enabledMetrics: [...defaultState.enabledMetrics]
  };

  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return nextState;

    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return nextState;
    }

    if (Array.isArray(parsed.activeSystems)) {
      // 只保留存在於設定檔中的系統名稱，並限制最多三個。
      const validSystems = parsed.activeSystems
        .filter((sys) => Object.prototype.hasOwnProperty.call(SYSTEM_PROFILES, sys))
        .slice(0, 3);
      if (validSystems.length > 0) {
        nextState.activeSystems = validSystems;
      }
    }

    if (Array.isArray(parsed.enabledMetrics) && parsed.enabledMetrics.length === ALL_METRICS.length) {
      const bools = parsed.enabledMetrics.map(Boolean);
      if (bools.filter(Boolean).length >= 3) {
        nextState.enabledMetrics = bools;
      }
    }
  } catch (_) {
    // 儲存資料格式異常時，不中斷程式，改用預設狀態。
  }
  return nextState;
}

export function saveUserState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (_) {
    // 瀏覽器可能停用儲存或超出配額；此時仍允許當次畫面正常操作。
  }
}