const STORAGE_KEY = 'radar_widget_state_v2';

export function loadSavedState(defaultState, data) {
  const nextState = {
    activeFactions: [...defaultState.activeFactions],
    activeClasses: { ...defaultState.activeClasses },
    enabledMetrics: [...defaultState.enabledMetrics],
    selectedMetricId: null
  };

  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return nextState;

    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return nextState;

    const factionIds = new Set(data.factions.map((faction) => faction.definition.id));
    const maxFactions = data.systemConfig.limits.maxSelectedFactions;
    if (Array.isArray(parsed.activeFactions)) {
      const activeFactions = [...new Set(parsed.activeFactions)]
        .filter((factionId) => factionIds.has(factionId))
        .slice(0, maxFactions);
      if (activeFactions.length > 0) nextState.activeFactions = activeFactions;
    }

    if (parsed.activeClasses && typeof parsed.activeClasses === 'object' && !Array.isArray(parsed.activeClasses)) {
      data.factions.forEach((faction) => {
        const factionId = faction.definition.id;
        const variants = faction.scores.classes || {};
        const variantId = parsed.activeClasses[factionId];
        if (Object.prototype.hasOwnProperty.call(variants, variantId)) {
          nextState.activeClasses[factionId] = variantId;
        }
      });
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
