// 以目前模組位置為基準組合資料路徑，不受頁面網址影響。
const DATA_DIRECTORY = new URL('../../data/', import.meta.url);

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

function formatId(id) {
  return id.replace(/(^|-)([a-z])/g, (_, separator, letter) => `${separator}${letter.toUpperCase()}`).replace(/-/g, ' ');
}

export function getProfileName(faction, branchId, classId) {
  const definition = faction.definition;
  const branch = (definition.branches || []).find((item) => item.id === branchId);
  const classDefinition = (definition.classes || []).find((item) => item.id === classId);
  const className = definition.scoreProfileNames && definition.scoreProfileNames[classId];
  return `${branch ? branch.name : formatId(branchId)} · ${className || (classDefinition ? classDefinition.name : formatId(classId))}`;
}

export function getProfileKey(factionId, branchId, classId) {
  // 將體系、分支與階位組合成唯一鍵。
  return `${factionId}:${branchId}:${classId}`;
}

// 只建立分數檔實際提供數值的組合，避免出現無法繪圖的選項。
export function getSelectableProfiles(data) {
  return data.factions.flatMap((faction) =>
    Object.entries(faction.scores.branches || {}).flatMap(([branchId, branchScores]) =>
      Object.keys(branchScores.classes || {}).map((classId) => ({
        factionId: faction.definition.id,
        branchId,
        classId,
        key: getProfileKey(faction.definition.id, branchId, classId),
        label: `${faction.definition.name} · ${getProfileName(faction, branchId, classId)}`
      }))
    )
  );
}

export function createDefaultState(data) {
  const maxProfiles = data.systemConfig.limits.maxSelectedProfiles;
  const configuredDefaults = data.systemConfig.defaults.activeFactionProfiles || {};
  const selectableProfiles = getSelectableProfiles(data);
  const activeProfiles = [];
  const addProfile = (profile) => {
    if (profile && activeProfiles.length < maxProfiles &&
      !activeProfiles.some((active) => active.key === profile.key)) {
      activeProfiles.push(profile);
    }
  };

  // 優先採用設定檔預設值；若識別碼已過期，改用該體系第一個有效組合。
  Object.entries(configuredDefaults).forEach(([factionId, preferredProfile]) => {
    const configuredProfile = selectableProfiles.find((profile) =>
      profile.factionId === factionId &&
      profile.branchId === preferredProfile.branchId &&
      profile.classId === preferredProfile.classId);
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
    activeProfiles: activeProfiles.map(({ factionId, branchId, classId }) => ({ factionId, branchId, classId })),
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
