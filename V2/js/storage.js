import { ALL_METRICS, SYSTEM_PROFILES } from './profiles.js';

const STORAGE_KEY = 'radar_widget_state_v1';

export function loadSavedState(defaultState) {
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
  } catch (_) {}

  return nextState;
}

export function saveUserState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (_) {}
}