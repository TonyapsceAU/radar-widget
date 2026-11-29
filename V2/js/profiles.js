// 以目前模組位置為基準組合資料路徑，不受頁面網址影響。
const DATA_DIRECTORY = new URL('../data/', import.meta.url);

// 統一讀取 JSON，HTTP 錯誤會帶出檔案路徑與狀態碼。
async function fetchJson(url) {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Unable to load ${url.pathname}: HTTP ${response.status}`);
  }
  return response.json();
}

export async function loadRadarData() {
  const manifestUrl = new URL('radar-manifest.json', DATA_DIRECTORY);
  // 設定檔與資料清單彼此獨立，可同時載入以縮短初始化時間。
  const [manifest, systemConfig] = await Promise.all([
    fetchJson(manifestUrl),
    fetchJson(new URL('system-config.json', DATA_DIRECTORY))
  ]);

  if (!Array.isArray(manifest.factions) || !manifest.metrics) {
    throw new Error('The radar manifest must define metrics and factions.');
  }

  const [metricData, factions] = await Promise.all([
    fetchJson(new URL(manifest.metrics, manifestUrl)),
    // 清單中的每個體系都要同時讀取名稱定義與分數資料。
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
  // 分數變體未對應到 classes／branches 時，先使用資料檔提供的別名。
  const profileName = definition.scoreProfileNames && definition.scoreProfileNames[variantId];
  if (profileName) return profileName;
  const normalizedId = variantId.replace(/-school$/, '');
  const variant = [...(definition.classes || []), ...(definition.branches || [])]
    .find((item) => item.id === variantId || item.id === normalizedId);
  return variant
    ? variant.name
    : variantId.replace(/(^|-)([a-z])/g, (_, separator, letter) => `${separator}${letter.toUpperCase()}`).replace(/-/g, ' ');
}

export function getProfileKey(factionId, variantId) {
  // 將體系與分支組合成唯一鍵，讓同一體系的不同分支可分別比較。
  return `${factionId}:${variantId}`;
}

// 只建立分數檔實際提供數值的組合，避免出現無法繪圖的選項。
export function getSelectableProfiles(data) {
  return data.factions.flatMap((faction) =>
    Object.keys(faction.scores.classes || {}).map((variantId) => ({
      factionId: faction.definition.id,
      variantId,
      key: getProfileKey(faction.definition.id, variantId),
      label: `${faction.definition.name} · ${getVariantName(faction, variantId)}`
    }))
  );
}

export function createDefaultState(data) {
  const maxProfiles = data.systemConfig.limits.maxSelectedFactions;
  const configuredDefaults = data.systemConfig.defaults.activeFactionClasses || {};
  const selectableProfiles = getSelectableProfiles(data);
  const activeProfiles = [];
  const addProfile = (profile) => {
    if (profile && activeProfiles.length < maxProfiles &&
      !activeProfiles.some((active) => active.key === profile.key)) {
      activeProfiles.push(profile);
    }
  };

  // 優先採用設定檔預設值；若識別碼已過期，改用該體系第一個有效分支。
  Object.entries(configuredDefaults).forEach(([factionId, variantId]) => {
    const configuredProfile = selectableProfiles.find((profile) =>
      profile.factionId === factionId && profile.variantId === variantId);
    addProfile(configuredProfile || selectableProfiles.find((profile) => profile.factionId === factionId));
  });

  for (const faction of data.factions) {
    const factionId = faction.definition.id;
    if (!activeProfiles.some((profile) => profile.factionId === factionId)) {
      addProfile(selectableProfiles.find((profile) => profile.factionId === factionId));
    }
    if (activeProfiles.length >= Math.min(2, maxProfiles)) break;
  }

  return {
    activeProfiles: activeProfiles.map(({ factionId, variantId }) => ({ factionId, variantId })),
    enabledMetrics: data.metrics.filter((metric) => metric.enabled !== false).map((metric) => metric.id),
    selectedMetricId: null
  };
}

export function calculateMetricScore(data, score, metric) {
  const mode = data.systemConfig.defaults.subMetricCalculation;
  // 手動模式以主指標分數為準；其他模式由子指標依設定彙整。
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
    // 加權平均只計入有有效分數與正權重的子指標。
    const weightedValues = values.filter((item) => Number.isFinite(item.weight) && item.weight > 0);
    const totalWeight = weightedValues.reduce((sum, item) => sum + item.weight, 0);
    if (totalWeight === 0) return Number.isFinite(score.value) ? score.value : null;
    total = weightedValues.reduce((sum, item) => sum + item.value * item.weight, 0) / totalWeight;
  }
  return Math.round(total * 100) / 100;
}
