import { getProfileKey } from '../data/profiles.js';

export function getBaseMetricScore(faction, profile, metric) {
  return faction.scores.branches[profile.branchId]?.classes?.[profile.classId]?.metrics?.[metric.id] || null;
}

export function getEditedMetricScore(state, profile, metric, baseScore) {
  const override = state.scoreOverrides?.[getProfileKey(profile.factionId, profile.branchId, profile.classId)]?.[metric.id];
  if (!override) return baseScore;
  return {
    ...(baseScore || {}),
    ...(Number.isFinite(override.value) ? { value: override.value } : {}),
    subMetrics: {
      ...((baseScore && baseScore.subMetrics) || {}),
      ...(override.subMetrics || {})
    }
  };
}

export function formatScore(value) {
  return Number.isInteger(value) ? String(value) : String(Number(value.toFixed(2)));
}