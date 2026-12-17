import { getProfileKey, getSelectableProfiles } from '../data/profiles.js';

// 狀態結構變更時更新版本，避免舊格式被誤當成目前設定讀取。
const STORAGE_KEY = 'radar_widget_state_v4';
const DATA_STORAGE_KEY = 'radar-workspace';

export function transformWorkspaceToRuntimeData(workspace) {
  const factionsMap = workspace?.factions || {};
  const scoresMap = workspace?.scores || {};
  const runtimeData = {
    metrics: structuredClone(workspace?.metrics || []),
    systemConfig: structuredClone(workspace?.systemConfig || {}),
    factions: Object.keys(factionsMap).map((factionId) => ({
      definition: structuredClone(factionsMap[factionId]),
      scores: structuredClone(scoresMap[factionId] || {
        version: 1,
        factionId,
        branches: {}
      })
    }))
  };
  return runtimeData;
}

export function transformRuntimeDataToWorkspace(data) {
  const workspace = createEmptyWorkspace();
  workspace.systemConfig = structuredClone(data.systemConfig || {});
  workspace.metrics = structuredClone(data.metrics || []);
  (data.factions || []).forEach((faction) => {
    const factionId = faction.definition.id;
    workspace.factions[factionId] = structuredClone(faction.definition);
    workspace.scores[factionId] = structuredClone(faction.scores || {
      version: 1,
      factionId,
      branches: {}
    });
  });
  workspace.manifest = {
    factions: Object.keys(workspace.factions),
    metrics: 'metrics.json'
  };
  return workspace;
}

export function createEmptyWorkspace() {
  return {
    version: 1,
    manifest: {
        factions: [],
        metrics: ''
    },
    systemConfig: {},
    metrics: [],
    factions: {},
    scores: {}
  };
}

export function loadRadarWorkspace() {
  try {
    const raw = localStorage.getItem(DATA_STORAGE_KEY);
    if (!raw) {
      return createEmptyWorkspace();
    }
    return JSON.parse(raw);
  } catch(error) {
    console.warn('Unable to load radar workspace.',error);
    return createEmptyWorkspace();
  }
}

export function saveRadarWorkspace(workspace){
  try {
    localStorage.setItem(DATA_STORAGE_KEY,JSON.stringify(workspace));
  } catch(error) {
    console.warn('Unable to save radar workspace.',error);
  }
}

export function loadSavedRadarData(data){
  try {
    const raw = localStorage.getItem(DATA_STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    data.factions = parsed.factions ??data.factions;
    data.metrics = parsed.metrics ??data.metrics;
  }catch(error) {
    console.warn('Unable to restore radar data.',error);
  }
}

export function saveRadarData(dataOrWorkspace) {
  try {
    const current = loadRadarWorkspace();
    // 若傳入的已是 workspace 物件（含 scores / systemConfig），直接完整保存；
    // 若只傳入含 factions / metrics 的局部物件，則與既有 workspace 合併。
    const isWorkspaceShape =
      dataOrWorkspace &&
      typeof dataOrWorkspace === 'object' &&
      !Array.isArray(dataOrWorkspace) &&
      ('scores' in dataOrWorkspace || 'systemConfig' in dataOrWorkspace || 'manifest' in dataOrWorkspace);

    const nextWorkspace = isWorkspaceShape
      ? {
          ...createEmptyWorkspace(),
          ...dataOrWorkspace,
          factions: dataOrWorkspace.factions ?? current.factions ?? {},
          scores: dataOrWorkspace.scores ?? current.scores ?? {},
          metrics: dataOrWorkspace.metrics ?? current.metrics ?? [],
          systemConfig: dataOrWorkspace.systemConfig ?? current.systemConfig ?? {}
        }
      : {
          ...current,
          factions: dataOrWorkspace?.factions ?? current.factions ?? {},
          metrics: dataOrWorkspace?.metrics ?? current.metrics ?? []
        };

    localStorage.setItem(DATA_STORAGE_KEY, JSON.stringify(nextWorkspace));
  } catch (error) {
    console.warn('Unable to save radar data.', error);
  }
}

// 載入後只接受仍存在於 JSON 定義中的選項，其他欄位保留預設值。
export function loadSavedState(defaultState, data) {
  // 複製預設陣列與物件，後續修改狀態時不會改到預設資料。
  const nextState = {
    activeProfiles: defaultState.activeProfiles.map((profile) => ({ ...profile })),
    enabledMetrics: [...defaultState.enabledMetrics],
    selectedMetricId: null,
    showAllSubMetrics: false,
    scoreOverrides: {},
    editorOpen: true,
    activeEditorTab: 'scores',
    activeFactionId: null,
    activeFactionEditorTab: 'basic',
    activeBranchId: null,
    activeClassId: null,
    activeMetricId: null,
    activeSubMetricId: null,
    hasUnsavedChanges: false,
    is3dMode : false,
    editingProfileKey: defaultState.activeProfiles.length
      ? getProfileKey(
        defaultState.activeProfiles[0].factionId,
        defaultState.activeProfiles[0].branchId,
        defaultState.activeProfiles[0].classId
      )
      : null
  };

  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return nextState;

    const parsed = JSON.parse(raw);
    // data.factions = parsed.factions ??data.factions;
    // data.metrics = parsed.metrics ??data.metrics;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return nextState;

    if (Array.isArray(parsed.activeProfiles)) {
      // 檢查體系、分支與階位組合是否有效，並移除重複項目。
      const selectableProfiles = getSelectableProfiles(data);
      const validKeys = new Set(selectableProfiles.map((profile) => profile.key));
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
    nextState.editorOpen = parsed.editorOpen === true;
    if (['scores', 'metrics', 'factions'].includes(parsed.activeEditorTab)){
      nextState.activeEditorTab = parsed.activeEditorTab;
      if (typeof parsed.activeFactionId === 'string') {
        nextState.activeFactionId = parsed.activeFactionId;
      }
      if (['basic', 'branches', 'classes'].includes(parsed.activeFactionEditorTab)){
        nextState.activeFactionEditorTab = parsed.activeFactionEditorTab;
      }
    }
    const activeProfileKeys = new Set(nextState.activeProfiles.map((profile) =>
      getProfileKey(profile.factionId, profile.branchId, profile.classId)));
    if (typeof parsed.editingProfileKey === 'string' && activeProfileKeys.has(parsed.editingProfileKey)) {
      nextState.editingProfileKey = parsed.editingProfileKey;
    } else {
      nextState.editingProfileKey = nextState.activeProfiles.length
        ? getProfileKey(
          nextState.activeProfiles[0].factionId,
          nextState.activeProfiles[0].branchId,
          nextState.activeProfiles[0].classId
        )
        : null;
    }

    if (parsed.scoreOverrides && typeof parsed.scoreOverrides === 'object' &&
      !Array.isArray(parsed.scoreOverrides)) {
      const selectableKeys = new Set(getSelectableProfiles(data).map((profile) => profile.key));
      const metricById = new Map(data.metrics.map((metric) => [metric.id, metric]));
      const { scoreMin, scoreMax } = data.systemConfig.limits;
      Object.entries(parsed.scoreOverrides).forEach(([profileKey, profileOverrides]) => {
        if (!selectableKeys.has(profileKey) || !profileOverrides ||
          typeof profileOverrides !== 'object' || Array.isArray(profileOverrides)) return;
        const validOverrides = {};
        Object.entries(profileOverrides).forEach(([metricId, override]) => {
          const metric = metricById.get(metricId);
          if (!metric || !override || typeof override !== 'object' || Array.isArray(override)) return;
          const validOverride = {};
          if (Number.isFinite(override.value) &&
            override.value >= scoreMin && override.value <= scoreMax) {
            validOverride.value = override.value;
          }
          const subMetricIds = new Set(metric.subMetrics.map((subMetric) => subMetric.id));
          if (override.subMetrics && typeof override.subMetrics === 'object' &&
            !Array.isArray(override.subMetrics)) {
            const subMetrics = {};
            Object.entries(override.subMetrics).forEach(([subMetricId, value]) => {
              if (subMetricIds.has(subMetricId) && Number.isFinite(value) &&
                value >= scoreMin && value <= scoreMax) {
                subMetrics[subMetricId] = value;
              }
            });
            if (Object.keys(subMetrics).length) validOverride.subMetrics = subMetrics;
          }
          if (Object.keys(validOverride).length) validOverrides[metricId] = validOverride;
        });
        if (Object.keys(validOverrides).length) nextState.scoreOverrides[profileKey] = validOverrides;
      });
    }

    if (typeof parsed.activeBranchId === 'string'){
      nextState.activeBranchId = parsed.activeBranchId;
    }
    if (typeof parsed.activeClassId === 'string') {
      nextState.activeClassId = parsed.activeClassId;
    }
    if (typeof parsed.activeMetricId === 'string'){
      nextState.activeMetricId = parsed.activeMetricId;
    }
    if (typeof parsed.activeSubMetricId === 'string') {
      nextState.activeSubMetricId = parsed.activeSubMetricId;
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

async function writeJsonToDirectory(dirHandle, filename, payload) {
  const fileHandle = await dirHandle.getFileHandle(filename, { create: true });
  const writable = await fileHandle.createWritable();
  await writable.write(JSON.stringify(payload, null, 2));
  await writable.close();
}

function downloadSingleJsonFile(filename, payload) {
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json;charset=utf-8'
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function exportWorkspaceToDirectory(workspace) {
  const safeWorkspace = {
    ...createEmptyWorkspace(),
    ...(workspace || {}),
    factions: workspace?.factions || {},
    scores: workspace?.scores || {},
    metrics: workspace?.metrics || [],
    systemConfig: workspace?.systemConfig || {}
  };

  const factionEntries = Object.entries(safeWorkspace.factions).map(([key, def]) => {
    const id = def?.id || key;
    const scoreObj = safeWorkspace.scores[key] || safeWorkspace.scores[id] || {
      version: 1,
      factionId: id,
      branches: {}
    };
    const scoreFileId = scoreObj.factionId || id;
    return {
      id,
      scoreFileId,
      definition: def,
      scores: {
        ...scoreObj,
        factionId: scoreFileId
      }
    };
  });

  const manifestPayload = {
    version: safeWorkspace.version || 1,
    metrics: './metrics.json',
    factions: factionEntries.map((entry) => ({
      id: entry.id,
      definition: `./factions/${entry.id}.json`,
      scores: `./scores/${entry.scoreFileId}.json`
    }))
  };

  // 支援 File System Access API（Chrome / Edge）：選一次資料夾即批次建立並寫入所有檔案
  if (typeof window.showDirectoryPicker === 'function') {
    const rootDir = await window.showDirectoryPicker({ mode: 'readwrite' });
    const factionsDir = await rootDir.getDirectoryHandle('factions', { create: true });
    const scoresDir = await rootDir.getDirectoryHandle('scores', { create: true });

    await writeJsonToDirectory(rootDir, 'metrics.json', {
      version: safeWorkspace.version || 1,
      metrics: safeWorkspace.metrics
    });
    await writeJsonToDirectory(rootDir, 'system-config.json', safeWorkspace.systemConfig);
    await writeJsonToDirectory(rootDir, 'radar-manifest.json', manifestPayload);

    for (const entry of factionEntries) {
      await writeJsonToDirectory(factionsDir, `${entry.id}.json`, entry.definition);
      await writeJsonToDirectory(scoresDir, `${entry.scoreFileId}.json`, entry.scores);
    }
    return { mode: 'directory', count: 3 + factionEntries.length * 2 };
  }

  // 不支援目錄選擇器時，退回單一合併檔下載（避免多次確認視窗）
  downloadSingleJsonFile('radar-workspace.json', safeWorkspace);
  return { mode: 'fallback-single', count: 1 };
}

export function exportWorkspaceAsMergedJsonFile(workspace, filename = 'radar-bundle.json') {
  const safeWorkspace = {
    ...createEmptyWorkspace(),
    ...(workspace || {}),
    factions: workspace?.factions || {},
    scores: workspace?.scores || {},
    metrics: workspace?.metrics || [],
    systemConfig: workspace?.systemConfig || {}
  };

  const mergedPayload = {
    version: safeWorkspace.version || 1,
    exportedAt: new Date().toISOString(),
    manifest: safeWorkspace.manifest || {
      factions: Object.keys(safeWorkspace.factions),
      metrics: 'metrics.json'
    },
    systemConfig: safeWorkspace.systemConfig,
    metrics: safeWorkspace.metrics,
    factions: safeWorkspace.factions,
    scores: safeWorkspace.scores
  };

  downloadSingleJsonFile(filename, mergedPayload);
  return { mode: 'merged-single', filename };
}

function downloadDataUrl(filename, dataUrl) {
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
}

export function exportRadarCanvasImage(format = 'png', filename = null) {
  const canvas = document.getElementById('radarCanvas');
  if (!canvas) return;

  const isJpeg = format === 'jpeg' || format === 'jpg';
  const mimeType = isJpeg ? 'image/jpeg' : 'image/png';
  const finalName = filename || `radar-chart.${isJpeg ? 'jpg' : 'png'}`;

  if (!isJpeg) {
    downloadDataUrl(finalName, canvas.toDataURL(mimeType));
    return;
  }

  // JPEG 不支援透明底，先鋪一層背景色避免變黑
  const bgColor =
    getComputedStyle(document.body).getPropertyValue('--surface-bright').trim() || '#111827';
  const tempCanvas = document.createElement('canvas');
  tempCanvas.width = canvas.width;
  tempCanvas.height = canvas.height;
  const ctx = tempCanvas.getContext('2d');
  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, tempCanvas.width, tempCanvas.height);
  ctx.drawImage(canvas, 0, 0);

  downloadDataUrl(finalName, tempCanvas.toDataURL(mimeType, 0.92));
}

// 範例：搭配 jsPDF（需先載入 jspdf）將雷達圖圖片包成 PDF 下載
export function exportRadarCanvasPdf(filename = 'radar-chart.pdf') {
  const canvas = document.getElementById('radarCanvas');
  const JsPDF = window.jspdf?.jsPDF;
  if (!canvas || !JsPDF) {
    console.warn('Unable to export PDF: canvas or jsPDF is not available.');
    return;
  }

  // 取得目前主題的背景色（深色 / 淺色模式皆適用）
  const bgColor =
    getComputedStyle(document.body).getPropertyValue('--surface-bright').trim() ||
    getComputedStyle(document.documentElement).getPropertyValue('--surface-bright').trim() ||
    '#0f172a';

  const tempCanvas = document.createElement('canvas');
  tempCanvas.width = canvas.width;
  tempCanvas.height = canvas.height;
  const ctx = tempCanvas.getContext('2d');
  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, tempCanvas.width, tempCanvas.height);
  ctx.drawImage(canvas, 0, 0);

  const imgData = tempCanvas.toDataURL('image/png');
  const doc = new JsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  const margin = 36;
  const maxW = pageWidth - margin * 2;
  const maxH = pageHeight - margin * 2;
  const ratio = Math.min(maxW / tempCanvas.width, maxH / tempCanvas.height);
  const drawW = tempCanvas.width * ratio;
  const drawH = tempCanvas.height * ratio;
  const x = (pageWidth - drawW) / 2;
  const y = (pageHeight - drawH) / 2;

  doc.addImage(imgData, 'PNG', x, y, drawW, drawH);
  doc.save(filename);
}

export function applyScoreOverridesToRuntimeData(data, state) {
  const overridesMap = state?.scoreOverrides || {};
  Object.entries(overridesMap).forEach(([profileKey, metricOverrides]) => {
    const [factionId, branchId, classId] = profileKey.split(':');
    if (!factionId || !branchId || !classId || !metricOverrides) return;

    const faction = (data.factions || []).find((item) => item.definition?.id === factionId);
    if (!faction) return;

    faction.scores = faction.scores || { version: 1, factionId, branches: {} };
    faction.scores.branches = faction.scores.branches || {};
    faction.scores.branches[branchId] = faction.scores.branches[branchId] || { classes: {} };
    faction.scores.branches[branchId].classes = faction.scores.branches[branchId].classes || {};
    faction.scores.branches[branchId].classes[classId] =
      faction.scores.branches[branchId].classes[classId] || { metrics: {} };

    const classMetrics = faction.scores.branches[branchId].classes[classId].metrics;
    Object.entries(metricOverrides).forEach(([metricId, override]) => {
      if (!override || typeof override !== 'object') return;
      classMetrics[metricId] = classMetrics[metricId] || { subMetrics: {} };
      classMetrics[metricId].subMetrics = classMetrics[metricId].subMetrics || {};
      if (Number.isFinite(override.value)) {
        classMetrics[metricId].value = override.value;
      }
      if (override.subMetrics && typeof override.subMetrics === 'object') {
        Object.entries(override.subMetrics).forEach(([subMetricId, scoreVal]) => {
          if (Number.isFinite(scoreVal)) {
            classMetrics[metricId].subMetrics[subMetricId] = scoreVal;
          }
        });
      }
    });
  });
}
