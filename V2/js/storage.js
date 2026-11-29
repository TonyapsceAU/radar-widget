import { getProfileKey, getSelectableProfiles } from './profiles.js';

const STORAGE_KEY = 'radar_widget_state_v3';

export function loadSavedState(defaultState, data) {
  const nextState = {
    activeProfiles: defaultState.activeProfiles.map((profile) => ({ ...profile })),
    enabledMetrics: [...defaultState.enabledMetrics],
    selectedMetricId: null
  };

  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return nextState;

    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return nextState;

    if (Array.isArray(parsed.activeProfiles)) {
      const validKeys = new Set(getSelectableProfiles(data).map((profile) => profile.key));
      const activeProfiles = [];
      parsed.activeProfiles.forEach((profile) => {
        if (!profile || typeof profile.factionId !== 'string' || typeof profile.variantId !== 'string') return;
        const key = getProfileKey(profile.factionId, profile.variantId);
        if (validKeys.has(key) && !activeProfiles.some((item) => getProfileKey(item.factionId, item.variantId) === key)) {
          activeProfiles.push({ factionId: profile.factionId, variantId: profile.variantId });
        }
      });
      if (activeProfiles.length > 0) {
        nextState.activeProfiles = activeProfiles.slice(0, data.systemConfig.limits.maxSelectedFactions);
      }
    }

    if (Array.isArray(parsed.enabledMetrics)) {
      const metricIds = new Set(data.metrics.map((metric) => metric.id));
      const enabledMetrics = [...new Set(parsed.enabledMetrics)]
        .filter((metricId) => metricIds.has(metricId));
      if (enabledMetrics.length >= data.systemConfig.limits.minActiveMetrics) {
        nextState.enabledMetrics = enabledMetrics;
      }
    }

    if (data.metrics.some((metric) =>
      metric.id === parsed.selectedMetricId && nextState.enabledMetrics.includes(metric.id))) {
      nextState.selectedMetricId = parsed.selectedMetricId;
    }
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
