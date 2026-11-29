const DATA_DIRECTORY = new URL('../data/', import.meta.url);

async function fetchJson(url) {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Unable to load ${url.pathname}: HTTP ${response.status}`);
  }
  return response.json();
}

export async function loadRadarData() {
  const manifestUrl = new URL('radar-manifest.json', DATA_DIRECTORY);
  const [manifest, systemConfig] = await Promise.all([
    fetchJson(manifestUrl),
    fetchJson(new URL('system-config.json', DATA_DIRECTORY))
  ]);

  if (!Array.isArray(manifest.factions) || !manifest.metrics) {
    throw new Error('The radar manifest must define metrics and factions.');
  }

  const [metricData, factions] = await Promise.all([
    fetchJson(new URL(manifest.metrics, manifestUrl)),
    Promise.all(manifest.factions.map(async (entry) => {
      const [definition, scores] = await Promise.all([
        fetchJson(new URL(entry.definition, manifestUrl)),
        fetchJson(new URL(entry.scores, manifestUrl))
      ]);
      if (definition.id !== entry.id || scores.factionId !== entry.id) {
        throw new Error(`Faction data does not match manifest entry "${entry.id}".`);
      }
      return { definition, scores };
    }))
  ]);

  if (!Array.isArray(metricData.metrics) || factions.length === 0) {
    throw new Error('Radar data must include at least one faction and metric.');
  }

  return { metrics: metricData.metrics, factions, systemConfig };
}

export function getVariantName(faction, variantId) {
  const definition = faction.definition;
  const normalizedId = variantId.replace(/-school$/, '');
  const variant = [...(definition.classes || []), ...(definition.branches || [])]
    .find((item) => item.id === variantId || item.id === normalizedId);
  return variant
    ? variant.name
    : variantId.replace(/(^|-)([a-z])/g, (_, separator, letter) => `${separator}${letter.toUpperCase()}`).replace(/-/g, ' ');
}

export function createDefaultState(data) {
  const maxFactions = data.systemConfig.limits.maxSelectedFactions;
  const configuredDefaults = data.systemConfig.defaults.activeFactionClasses || {};
  const factionsById = new Map(data.factions.map((faction) => [faction.definition.id, faction]));
  const activeFactions = Object.keys(configuredDefaults)
    .filter((factionId) => factionsById.has(factionId))
    .slice(0, maxFactions);

  for (const faction of data.factions) {
    if (activeFactions.length >= Math.min(2, maxFactions)) break;
    const factionId = faction.definition.id;
    if (!activeFactions.includes(factionId)) activeFactions.push(factionId);
  }

  const activeClasses = {};
  data.factions.forEach((faction) => {
    const factionId = faction.definition.id;
    const variants = Object.keys(faction.scores.classes || {});
    if (variants.length === 0) return;
    const configuredVariant = configuredDefaults[factionId];
    activeClasses[factionId] = variants.includes(configuredVariant)
      ? configuredVariant
      : variants[0];
  });

  return {
    activeFactions,
    activeClasses,
    enabledMetrics: data.metrics.filter((metric) => metric.enabled !== false).map((metric) => metric.id),
    selectedMetricId: null
  };
}

export function calculateMetricScore(data, score, metric) {
  const mode = data.systemConfig.defaults.subMetricCalculation;
  if (mode === 'manual') return Number.isFinite(score.value) ? score.value : null;

  const values = metric.subMetrics
    .map((subMetric) => ({
      value: score.subMetrics && score.subMetrics[subMetric.id],
      weight: subMetric.weight
    }))
    .filter((item) => Number.isFinite(item.value));
  if (values.length === 0) return Number.isFinite(score.value) ? score.value : null;

  let total;
  if (mode === 'average') {
    total = values.reduce((sum, item) => sum + item.value, 0) / values.length;
  } else {
    const weightedValues = values.filter((item) => Number.isFinite(item.weight) && item.weight > 0);
    const totalWeight = weightedValues.reduce((sum, item) => sum + item.weight, 0);
    if (totalWeight === 0) return Number.isFinite(score.value) ? score.value : null;
    total = weightedValues.reduce((sum, item) => sum + item.value * item.weight, 0) / totalWeight;
  }
  return Math.round(total * 100) / 100;
}
