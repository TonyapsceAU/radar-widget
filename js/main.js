import { createDefaultState, getProfileKey, loadRadarData } from './data/profiles.js';
import { 
  loadSavedState, 
  saveUserState, 
  saveRadarData, 
  loadRadarWorkspace,
  transformRuntimeDataToWorkspace,
  transformWorkspaceToRuntimeData,
  saveRadarWorkspace,
  exportWorkspaceToDirectory,
  exportWorkspaceAsMergedJsonFile,
  exportRadarCanvasImage,
  exportRadarCanvasPdf,
  applyScoreOverridesToRuntimeData
} from './core/storage.js';
import { initRadarChart, updateRadarChart } from './chart/radarChart.js';
import { renderChartNavigation, renderControls, renderTacticalBanner } from './controls/controls.js';
import { renderEditor } from './editor/editorPanel.js';
import {initializeTheme,toggleTheme} from './core/theme.js';
import { syncState } from './core/stateManager.js';
import { initializeResizeHandles } from './core/resize.js';
import { mountRadar3D, updateRadar3D, unmountRadar3D, setRadar3DLabelsVisible } from './chart/radar3dPrototype.js';

let themePreference = initializeTheme();

function startApp(runtimeData){
  applyChartTitle(runtimeData)
  const defaults = createDefaultState(runtimeData);
  const state = loadSavedState(defaults,runtimeData);
  waitForChart(runtimeData,state);
}

// 將資料或圖表初始化錯誤顯示在圖表區，同時保留錯誤記錄供除錯。
function showErrorFallback(message, error) {
  console.error(message, error);
  const container = document.getElementById('chart-zone');
  if (!container) return;
  const notice = document.createElement('div');
  notice.style.cssText = 'padding:16px;text-align:center;';
  notice.textContent = message;
  container.replaceChildren(notice);
}

function renameMapKey(map, oldKey, newKey) {
  if (!map || !(oldKey in map)) return;
  map[newKey] = map[oldKey];
  delete map[oldKey];
}

function forEachClassScores(data, callback) {
  (data.factions || []).forEach((faction) => {
    Object.values(faction.scores?.branches || {}).forEach((branchScores) => {
      Object.values(branchScores.classes || {}).forEach(callback);
    });
  });
}

function createDefaultMetricsScores(metrics) {
  const result = {};
  (metrics || []).forEach((metric) => {
    const subMetrics = {};
    (metric.subMetrics || []).forEach((sub) => {
      subMetrics[sub.id] = 0;
    });
    result[metric.id] = { subMetrics };
  });
  return result;
}

function ensureLatestWorkspaceSaved(data, state, handlers) {
  if (state.hasUnsavedChanges) {
    handlers.onSaveChanges();
  } else if (!Object.keys(loadRadarWorkspace().factions || {}).length) {
    saveRadarWorkspace(transformRuntimeDataToWorkspace(data));
  }
  return loadRadarWorkspace();
}

function waitForChart(data, state, tries = 100) {
  if (typeof window.Chart === 'undefined') {
    if (tries <= 0) {
      showErrorFallback(
        '圖表函式庫載入失敗，請檢查網路後重新整理頁面。',
        new Error('Chart.js failed to load')
      );
      return;
    }
    setTimeout(() => waitForChart(data, state, tries - 1), 30);
    return;
  }

  Promise.resolve()
    .then(() => document.fonts.ready)
    .then(() => {
      let handlers;

      const markDirty = () => {
        state.hasUnsavedChanges = true;
      };

      const updateDirtyUi = () => {
        const dirtyNotice = document.getElementById('dirtyNotice');
        const saveButton = document.getElementById('saveButton');
        const discardButton = document.getElementById('discardButton');
        if (dirtyNotice) dirtyNotice.hidden = false;
        if (saveButton) saveButton.disabled = false;
        if (discardButton) discardButton.disabled = false;
      };

      const returnToOverview = () => {
        state.selectedMetricId = null;
        state.showAllSubMetrics = false;
        handleStateChange();
      };

      const sync3dView = () => {
        const enabled3d = Boolean(state.is3dMode);
        const canvas2d = document.getElementById('radarCanvas');
        const legend2d = document.getElementById('radarLegend');
        const container3d = document.getElementById('radar3dContainer');
        const btn3d = document.getElementById('toggle3dMode');
        const controlsDeck = document.querySelector('.controls-deck');
        const toggle3dLabelsButton = document.getElementById('toggle3dLabels');
        const labelsVisible = state.show3dLabels === true;

        setRadar3DLabelsVisible(labelsVisible);

        if (toggle3dLabelsButton) {
          toggle3dLabelsButton.hidden = !enabled3d;
          toggle3dLabelsButton.style.display = enabled3d ? '' : 'none';
          toggle3dLabelsButton.setAttribute('aria-pressed', String(labelsVisible));
          toggle3dLabelsButton.textContent = labelsVisible ? '隱藏標籤' : '顯示標籤';
        }

        if (controlsDeck) {
          controlsDeck.dataset.mode3d = enabled3d ? 'true' : 'false';
        }
        renderControls(data, state, handlers);

        if (btn3d) {
          btn3d.setAttribute('aria-pressed', String(enabled3d));
          btn3d.textContent = enabled3d ? '回到 2D' : '3D 模式';
        }

        if (!enabled3d) {
          unmountRadar3D();
          if (container3d) {
            container3d.hidden = true;
            container3d.style.display = 'none';
            container3d.style.zIndex = '';
          }
          if (canvas2d) {
            canvas2d.hidden = false;
            canvas2d.style.display = '';
          }
          if (legend2d) {
            legend2d.hidden = false;
            legend2d.style.display = '';
          }
          return;
        }

        if (canvas2d) {
          canvas2d.hidden = true;
          canvas2d.style.display = 'none';
        }
        if (legend2d) {
          legend2d.hidden = true;
          legend2d.style.display = 'none';
        }
        if (container3d) {
          container3d.hidden = false;
          container3d.style.display = 'block';
          container3d.style.position = 'relative';
          container3d.style.zIndex = '5';
          container3d.style.width = '100%';
          container3d.style.height = '100%';
          container3d.style.minHeight = '420px';
          if (!container3d.querySelector('canvas')) {
            mountRadar3D(container3d, data, state);
          } else {
            updateRadar3D(data, state);
          }
        }
      };

      const handleStateChange = (options = {}) => {
        syncState(data, state, handlers, returnToOverview, options);
        sync3dView();
      };

      const commitDirtyChange = (options = {}) => {
        markDirty();
        handleStateChange(options);
        updateDirtyUi();
      };

      const resetEditorSelection = () => {
        state.activeBranchId = null;
        state.activeClassId = null;
        state.activeMetricId = null;
        state.activeSubMetricId = null;
      };

      handlers = {
        // Profile & metric view controls
        onChangeProfile(index, profile) {
          const duplicate = state.activeProfiles.some((active, activeIndex) =>
            activeIndex !== index &&
            active.factionId === profile.factionId &&
            active.branchId === profile.branchId &&
            active.classId === profile.classId
          );
          const notice = document.getElementById('profileNotice');
          if (duplicate) {
            if (notice) notice.textContent = '這組體系、分支與階位已在其他比較卡片中。';
            renderControls(data, state, handlers);
            return;
          }
          if (notice) notice.textContent = '';
          state.activeProfiles[index] = profile;
          handleStateChange();
        },
        onAddProfile(profile) {
          if (state.activeProfiles.length >= data.systemConfig.limits.maxSelectedProfiles) return;
          state.activeProfiles.push({
            factionId: profile.factionId,
            branchId: profile.branchId,
            classId: profile.classId
          });
          handleStateChange();
        },
        onRemoveProfile(index) {
          state.activeProfiles.splice(index, 1);
          handleStateChange();
        },
        onToggleMetric(metricId) {
          const isEnabled = state.enabledMetrics.includes(metricId);
          state.enabledMetrics = isEnabled
            ? state.enabledMetrics.filter((id) => id !== metricId)
            : [...state.enabledMetrics, metricId];
          if (!state.enabledMetrics.includes(state.selectedMetricId)) {
            state.selectedMetricId = null;
          }
          handleStateChange();
        },
        onSelectMetric(metricId) {
          state.selectedMetricId = metricId;
          handleStateChange();
        },
        onToggleAllSubMetrics() {
          state.showAllSubMetrics = !state.showAllSubMetrics;
          state.selectedMetricId = null;
          handleStateChange();
        },
        onToggle3dMode() {
          state.is3dMode = !state.is3dMode;
          handleStateChange();
        },

        // Editor navigation & persistence
        onToggleEditor() {
          state.editorOpen = !state.editorOpen;
          handleStateChange();
        },
        onChangeEditorTab(tabId) {
          state.activeEditorTab = tabId;
          resetEditorSelection();
          handleStateChange();
        },
        onSelectEditorProfile(profileKey) {
          state.editingProfileKey = profileKey;
          saveUserState(state);
          renderEditor(data, state, handlers);
        },
        onChangeScore(profile, metricId, subMetricId, value) {
          const profileKey = getProfileKey(profile.factionId, profile.branchId, profile.classId);
          state.scoreOverrides[profileKey] ??= {};
          state.scoreOverrides[profileKey][metricId] ??= { subMetrics: {} };
          state.scoreOverrides[profileKey][metricId].subMetrics[subMetricId] = value;
          commitDirtyChange({ renderControls: false, renderEditor: false });
        },
        onResetScores(profileKey) {
          delete state.scoreOverrides[profileKey];
          handleStateChange();
        },
        onSaveChanges() {
          applyScoreOverridesToRuntimeData(data, state);
          saveRadarData(transformRuntimeDataToWorkspace(data));
          state.hasUnsavedChanges = false;
          handleStateChange();
        },
        onDiscardChanges() {
          location.reload();
        },

        // Faction, branch & class editing
        onChangeFaction(factionId) {
          state.activeFactionId = factionId;
          resetEditorSelection();
          handleStateChange();
        },
        onChangeFactionEditorTab(tab) {
          state.activeFactionEditorTab = tab;
          resetEditorSelection();
          handleStateChange();
        },
        onSelectClass(classId) {
          state.activeClassId = classId;
          handleStateChange();
        },
        onBackToClassList() {
          state.activeClassId = null;
          handleStateChange();
        },
        onDeleteFaction() {
          if (data.factions.length <= 1) {
            alert('至少需要保留一個。');
            return;
          }
          const currentId = state.activeFactionId;
          const currentFaction = data.factions.find((f) => f.definition.id === currentId);
          if (!window.confirm(`確定刪除「${currentFaction?.definition?.name ?? currentId}」？`)) return;

          const currentIndex = data.factions.findIndex((f) => f.definition.id === currentId);
          data.factions = data.factions.filter((f) => f.definition.id !== currentId);
          const fallbackFaction = data.factions[Math.min(currentIndex, data.factions.length - 1)];
          state.activeFactionId = fallbackFaction.definition.id;
          state.activeFactionEditorTab = 'basic';
          commitDirtyChange();
        },
        onAddFaction() {
          const id = `new-faction-${Date.now()}`;
          const defaultBranchId = 'default';
          const defaultClassId = 'default-class';
          const defaultClassName = '預設階位';
          data.factions.push({
            definition: {
              id,
              name: '新體系',
              colorIndex: 1,
              desc: '',
              branches: [{ id: defaultBranchId, name: 'Default', desc: '' }],
              classes: [{ id: defaultClassId, name: defaultClassName, height: 1, desc: '' }],
              ProfileNames: { [defaultClassId]: defaultClassName }
            },
            scores: {
              version: 1,
              factionId: id,
              branches: {
                [defaultBranchId]: {
                  classes: { [defaultClassId]: { metrics: createDefaultMetricsScores(data.metrics) } }
                }
              }
            }
          });
          state.activeFactionId = id;
          state.activeFactionEditorTab = 'basic';
          commitDirtyChange();
        },
        onSelectBranch(branchId) {
          state.activeBranchId = branchId;
          handleStateChange();
        },
        onBackToBranchList() {
          state.activeBranchId = null;
          handleStateChange();
        },
        onAddBranch() {
          const faction = data.factions.find((item) => item.definition.id === state.activeFactionId);
          if (!faction) return;
          const branch = { id: `branch-${Date.now()}`, name: 'New Branch', desc: '' };
          faction.definition.branches = [...(faction.definition.branches || []), branch];
          faction.scores ??= { version: 1, factionId: faction.definition.id, branches: {} };
          faction.scores.branches ??= {};
          faction.scores.branches[branch.id] ??= {
            classes: Object.fromEntries(
              (faction.definition.classes || []).map((cls) => [
                cls.id,
                { metrics: createDefaultMetricsScores(data.metrics) }
              ])
            )
          };
          state.activeBranchId = branch.id;
          commitDirtyChange();
        },
        onDeleteBranch(branchId) {
          if (!confirm(`確定刪除「${branchId}」？`)) return;
          const faction = data.factions.find((item) => item.definition.id === state.activeFactionId);
          if (!faction) return;
          faction.definition.branches = faction.definition.branches.filter((item) => item.id !== branchId);
          state.activeBranchId = null;
          commitDirtyChange();
        },
        onUpdateBranchField(branchId, field, value) {
          const faction = data.factions.find((item) => item.definition.id === state.activeFactionId);
          const branches = faction?.definition.branches || [];
          const target = branches.find((item) => item.id === branchId);
          if (!target) return;

          if (field === 'id') {
            if (value === branchId) return;
            if (branches.some((item) => item.id === value)) {
              alert(`分支 ID「${value}」已存在。`);
              handleStateChange();
              return;
            }
            target.id = value;
            renameMapKey(faction.scores?.branches, branchId, value);
            state.activeProfiles.forEach((profile) => {
              if (profile.factionId === faction.definition.id && profile.branchId === branchId) {
                profile.branchId = value;
              }
            });
            if (state.activeBranchId === branchId) state.activeBranchId = value;
            commitDirtyChange();
            return;
          }

          target[field] = value;
          commitDirtyChange({ renderEditor: false });
        },
        onAddClass() {
          const faction = data.factions.find((item) => item.definition.id === state.activeFactionId);
          if (!faction) return;
          const newClass = {
            id: `class-${Date.now()}`,
            name: '新階位',
            height: data.systemConfig.limits.classHeightMin ?? 1,
            desc: ''
          };
          faction.definition.classes = [...(faction.definition.classes || []), newClass];
          faction.scores ??= { version: 1, factionId: faction.definition.id, branches: {} };
          faction.scores.branches ??= {};
          (faction.definition.branches || []).forEach((branch) => {
            faction.scores.branches[branch.id] ??= { classes: {} };
            faction.scores.branches[branch.id].classes ??= {};
            faction.scores.branches[branch.id].classes[newClass.id] = {
              metrics: createDefaultMetricsScores(data.metrics)
            };
          });
          state.activeClassId = newClass.id;
          commitDirtyChange();
        },
        onDeleteClass(classId) {
          const faction = data.factions.find((item) => item.definition.id === state.activeFactionId);
          if (!faction) return;
          const target = (faction.definition.classes || []).find((item) => item.id === classId);
          if (!window.confirm(`確定刪除「${target?.name ?? classId}」？`)) return;

          faction.definition.classes = (faction.definition.classes || []).filter((item) => item.id !== classId);
          Object.values(faction.scores?.branches || {}).forEach((branchScores) => {
            delete branchScores.classes?.[classId];
          });
          state.activeProfiles = state.activeProfiles.filter(
            (profile) => !(profile.factionId === faction.definition.id && profile.classId === classId)
          );
          if (state.activeClassId === classId) state.activeClassId = null;
          commitDirtyChange();
        },
        onUpdateFactionField(factionId, field, value) {
          const faction = data.factions.find((item) => item.definition.id === factionId);
          if (!faction) return;
          if (field === 'id') {
            if (value === factionId) return;
            if (data.factions.some((item) => item.definition.id === value)) {
              alert(`體系 ID「${value}」已存在。`);
              handleStateChange();
              return;
            }
            faction.definition.id = value;
            if (faction.scores) faction.scores.factionId = value;
            state.activeProfiles.forEach((profile) => {
              if (profile.factionId === factionId) profile.factionId = value;
            });
            if (state.activeFactionId === factionId) state.activeFactionId = value;
            commitDirtyChange();
            return;
          }
          faction.definition[field] = value;
          commitDirtyChange({ renderEditor: false });
        },
        onUpdateClassField(classId, field, value) {
          const faction = data.factions.find((item) => item.definition.id === state.activeFactionId);
          const classes = faction?.definition.classes || [];
          const target = classes.find((item) => item.id === classId);
          if (!target) return;

          if (field === 'id') {
            if (value === classId) return;
            if (classes.some((item) => item.id === value)) {
              alert(`階位 ID「${value}」已存在。`);
              handleStateChange();
              return;
            }
            target.id = value;
            Object.values(faction.scores?.branches || {}).forEach((branchScores) => {
              renameMapKey(branchScores.classes, classId, value);
            });
            state.activeProfiles.forEach((profile) => {
              if (profile.factionId === faction.definition.id && profile.classId === classId) {
                profile.classId = value;
              }
            });
            state.activeClassId = value;
            commitDirtyChange();
            return;
          }
          target[field] = value;
          commitDirtyChange({ renderEditor: false });
        },

        // Metrics & sub-metrics editing
        onSelectMetricEditor(metricId) {
          state.activeMetricId = metricId;
          state.activeSubMetricId = null;
          handleStateChange();
        },
        onBackToMetricList() {
          state.activeMetricId = null;
          state.activeSubMetricId = null;
          handleStateChange();
        },
        onAddMetricItem() {
          const id = `metric-${Date.now()}`;
          const defaultSubId = `${id}-sub-1`;
          data.metrics.push({
            id,
            name: '新主指標',
            desc: '',
            weight: 1,
            enabled: true,
            subMetrics: [{ id: defaultSubId, name: '預設次級指標', desc: '', weight: 1 }]
          });
          data.factions.forEach((faction) => {
            const factionId = faction?.definition?.id;
            if (!factionId) return;
            faction.scores ??= { version: 1, factionId, branches: {} };
            faction.scores.branches ??= {};
            (faction.definition?.branches || []).forEach((branch) => {
              faction.scores.branches[branch.id] ??= { classes: {} };
              faction.scores.branches[branch.id].classes ??= {};
              (faction.definition?.classes || []).forEach((cls) => {
                faction.scores.branches[branch.id].classes[cls.id] ??= { metrics: {} };
                faction.scores.branches[branch.id].classes[cls.id].metrics ??= {};
                faction.scores.branches[branch.id].classes[cls.id].metrics[id] = {
                  subMetrics: { [defaultSubId]: 0 }
                };
              });
            });
          });
          if (!state.enabledMetrics.includes(id)) state.enabledMetrics.push(id);
          state.activeMetricId = id;
          state.activeSubMetricId = null;
          commitDirtyChange();
        },
        onDeleteMetricItem(metricId) {
          const minActive = data.systemConfig?.limits?.minActiveMetrics ?? 3;
          if (data.metrics.length <= minActive) {
            alert(`至少需要保留 ${minActive} 個主指標。`);
            return;
          }
          const target = data.metrics.find((item) => item.id === metricId);
          if (!window.confirm(`確定刪除主指標「${target?.name ?? metricId}」？`)) return;

          data.metrics = data.metrics.filter((item) => item.id !== metricId);
          state.enabledMetrics = state.enabledMetrics.filter((id) => id !== metricId);
          if (state.selectedMetricId === metricId) state.selectedMetricId = null;
          if (state.activeMetricId === metricId) {
            state.activeMetricId = null;
            state.activeSubMetricId = null;
          }
          Object.values(state.scoreOverrides || {}).forEach((overrides) => delete overrides?.[metricId]);
          forEachClassScores(data, (classScores) => delete classScores.metrics?.[metricId]);
          commitDirtyChange();
        },
        onUpdateMetricField(metricId, field, value) {
          const metric = data.metrics.find((item) => item.id === metricId);
          if (!metric) return;

          if (field === 'id') {
            if (value === metricId) return;
            if (data.metrics.some((item) => item.id === value)) {
              alert(`指標 ID「${value}」已存在。`);
              handleStateChange();
              return;
            }
            metric.id = value;
            state.enabledMetrics = state.enabledMetrics.map((id) => (id === metricId ? value : id));
            if (state.selectedMetricId === metricId) state.selectedMetricId = value;
            if (state.activeMetricId === metricId) state.activeMetricId = value;
            Object.values(state.scoreOverrides || {}).forEach((overrides) =>
              renameMapKey(overrides, metricId, value)
            );
            forEachClassScores(data, (classScores) => renameMapKey(classScores.metrics, metricId, value));
            commitDirtyChange();
            return;
          }
          metric[field] = value;
          commitDirtyChange({ renderEditor: false });
        },
        onSelectSubMetricEditor(_metricId, subMetricId) {
          state.activeSubMetricId = subMetricId;
          handleStateChange();
        },
        onBackToMetricCard() {
          state.activeSubMetricId = null;
          handleStateChange();
        },
        onAddSubMetricItem(metricId) {
          const metric = data.metrics.find((item) => item.id === metricId);
          if (!metric) return;
          const subId = `sub-metric-${Date.now()}`;
          metric.subMetrics = [...(metric.subMetrics || []), { id: subId, name: '新次級指標', desc: '', weight: 0.25 }];
          state.activeSubMetricId = subId;
          commitDirtyChange();
        },
        onDeleteSubMetricItem(metricId, subMetricId) {
          const metric = data.metrics.find((item) => item.id === metricId);
          if (!metric) return;
          const target = (metric.subMetrics || []).find((item) => item.id === subMetricId);
          if (!window.confirm(`確定刪除次級指標「${target?.name ?? subMetricId}」？`)) return;

          metric.subMetrics = (metric.subMetrics || []).filter((item) => item.id !== subMetricId);
          if (state.activeSubMetricId === subMetricId) state.activeSubMetricId = null;
          Object.values(state.scoreOverrides || {}).forEach((overrides) => {
            delete overrides?.[metricId]?.subMetrics?.[subMetricId];
          });
          forEachClassScores(data, (classScores) => {
            delete classScores.metrics?.[metricId]?.subMetrics?.[subMetricId];
          });
          commitDirtyChange();
        },
        onUpdateSubMetricField(metricId, subMetricId, field, value) {
          const metric = data.metrics.find((item) => item.id === metricId);
          const subMetrics = metric?.subMetrics || [];
          const subMetric = subMetrics.find((item) => item.id === subMetricId);
          if (!subMetric) return;

          if (field === 'id') {
            if (value === subMetricId) return;
            if (subMetrics.some((item) => item.id === value)) {
              alert(`次級指標 ID「${value}」已存在。`);
              handleStateChange();
              return;
            }
            subMetric.id = value;
            if (state.activeSubMetricId === subMetricId) state.activeSubMetricId = value;
            Object.values(state.scoreOverrides || {}).forEach((overrides) =>
              renameMapKey(overrides?.[metricId]?.subMetrics, subMetricId, value)
            );
            forEachClassScores(data, (classScores) =>
              renameMapKey(classScores.metrics?.[metricId]?.subMetrics, subMetricId, value)
            );
            commitDirtyChange();
            return;
          }
          subMetric[field] = value;
          commitDirtyChange({ renderEditor: false });
        }
      };

      // Bind DOM listeners once
      document.getElementById('toggle3dMode')?.addEventListener('click', handlers.onToggle3dMode);
      document.getElementById('toggle3dLabels')?.addEventListener('click', () => {
        state.show3dLabels = state.show3dLabels !== true;
        setRadar3DLabelsVisible(state.show3dLabels);
        sync3dView();
      });
      document.getElementById('chartExpand')?.addEventListener('click', handlers.onToggleAllSubMetrics);
      document.getElementById('editorToggle')?.addEventListener('click', handlers.onToggleEditor);
      document.getElementById('editorClose')?.addEventListener('click', handlers.onToggleEditor);

      document.getElementById('themeToggle')?.addEventListener('click', () => {
        themePreference = toggleTheme(themePreference);
        updateRadarChart(data, state);
        renderControls(data, state, handlers);
        renderEditor(data, state, handlers);
      });

      document.getElementById('exportButton')?.addEventListener('click', async () => {
        const latestWorkspace = ensureLatestWorkspaceSaved(data, state, handlers);
        try {
          await exportWorkspaceToDirectory(latestWorkspace);
        } catch (error) {
          if (error?.name !== 'AbortError') {
            console.error('匯出資料夾失敗：', error);
            alert('匯出失敗，請確認瀏覽器具備該資料夾的寫入權限。');
          }
        }
      });

      const closeAppMenu = () => {
        if (appMenu) appMenu.hidden = true;
        appMenuButton?.setAttribute('aria-expanded', 'false');
      };

      document.getElementById('exportMergedButton')?.addEventListener('click', () => {
        const latestWorkspace = ensureLatestWorkspaceSaved(data, state, handlers);
        exportWorkspaceAsMergedJsonFile(latestWorkspace);
        closeAppMenu();
      });

      document.getElementById('exportImageButton')?.addEventListener('click', () => {
        ensureLatestWorkspaceSaved(data, state, handlers);
        exportRadarCanvasImage('png');
        closeAppMenu();
      });

      document.getElementById('exportPDFButton')?.addEventListener('click', () => {
        ensureLatestWorkspaceSaved(data, state, handlers);
        exportRadarCanvasPdf('radar-chart.pdf');
        closeAppMenu();
      });

      const settingsDialog = document.getElementById('settingsDialog');
      const settingsForm = document.getElementById('settingsForm');
      const settingsError = document.getElementById('settingsError');
      const settingLimitNames = [
        'maxSelectedProfiles',
        'minActiveMetrics',
        'scoreMin',
        'scoreMax',
        'scoreStep',
        'classHeightMin',
        'classHeightMax',
        'classHeightStep'
      ];

      const openSettings = () => {
        if (!settingsDialog || !settingsForm) return;
        const limits = data.systemConfig.limits || {};
        settingsForm.elements.title.value = data.systemConfig.title || '';
        settingsForm.elements.minActiveMetrics.max = String(data.metrics.length);
        settingLimitNames.forEach((name) => {
          settingsForm.elements[name].value = limits[name] ?? '';
        });
        if (settingsError) {
          settingsError.hidden = true;
          settingsError.textContent = '';
        }
        closeAppMenu();
        document.getElementById('settingsButton')?.setAttribute('aria-expanded', 'true');
        settingsDialog.showModal();
        settingsForm.elements.title.focus();
      };

      document.getElementById('settingsButton')?.addEventListener('click', openSettings);
      document.getElementById('settingsClose')?.addEventListener('click', () => settingsDialog?.close());
      document.getElementById('settingsCancel')?.addEventListener('click', () => settingsDialog?.close());
      settingsDialog?.addEventListener('close', () => {
        document.getElementById('settingsButton')?.setAttribute('aria-expanded', 'false');
      });
      settingsDialog?.addEventListener('click', (event) => {
        if (event.target === settingsDialog) settingsDialog.close();
      });
      settingsForm?.addEventListener('submit', (event) => {
        event.preventDefault();
        if (!settingsForm.reportValidity()) return;

        const formData = new FormData(settingsForm);
        const nextLimits = Object.fromEntries(settingLimitNames.map((name) => [name, Number(formData.get(name))]));
        const title = String(formData.get('title') || '').trim();
        let errorMessage = '';

        if (!title) errorMessage = '請輸入圖表標題。';
        else if (nextLimits.minActiveMetrics > data.metrics.length) errorMessage = `最少啟用主指標不可超過目前的 ${data.metrics.length} 個指標。`;
        else if (nextLimits.minActiveMetrics > state.enabledMetrics.length) errorMessage = '目前啟用的主指標數少於設定的最小值，請先啟用足夠的主指標。';
        else if (nextLimits.scoreMin >= nextLimits.scoreMax) errorMessage = '分數上限必須大於分數下限。';
        else if (nextLimits.scoreStep > nextLimits.scoreMax - nextLimits.scoreMin) errorMessage = '分數調整步進不可大於分數範圍。';
        else if (nextLimits.classHeightMin >= nextLimits.classHeightMax) errorMessage = '階位高度上限必須大於下限。';
        else if (nextLimits.classHeightStep > nextLimits.classHeightMax - nextLimits.classHeightMin) errorMessage = '高度調整步進不可大於高度範圍。';

        if (errorMessage) {
          settingsError.textContent = errorMessage;
          settingsError.hidden = false;
          return;
        }

        data.systemConfig = {
          ...data.systemConfig,
          title,
          limits: { ...data.systemConfig.limits, ...nextLimits }
        };
        if (state.activeProfiles.length > nextLimits.maxSelectedProfiles) {
          state.activeProfiles = state.activeProfiles.slice(0, nextLimits.maxSelectedProfiles);
        }
        applyChartTitle(data);
        const workspaceWithSettings = loadRadarWorkspace();
        workspaceWithSettings.systemConfig = structuredClone(data.systemConfig);
        saveRadarData(workspaceWithSettings);
        settingsDialog.close();
        handleStateChange();
      });

      // Initial render
      initRadarChart(data, state, renderTacticalBanner, handlers.onSelectMetric);
      renderControls(data, state, handlers);
      renderChartNavigation(data, state, returnToOverview);
      renderEditor(data, state, handlers);
      initializeResizeHandles();
    })
    .catch((error) => showErrorFallback('無法初始化雷達圖，請重新整理頁面。', error));
}


const DEFAULT_CHART_TITLE = '雷達圖';
function applyChartTitle(data) {
  const rawTitle = data?.systemConfig?.title;
  const title = typeof rawTitle === 'string' && rawTitle.trim()
    ? rawTitle.trim()
    : DEFAULT_CHART_TITLE;

  document.title = title;
  const heading = document.getElementById('chart-heading');
  if (heading) {
    heading.textContent = title;
  }
}

const appMenuButton = document.getElementById('appMenuButton');
const appMenu = document.getElementById('appMenu');
appMenuButton?.addEventListener('click',() => {
  const open = appMenu.hidden;
  appMenu.hidden = !open;
  appMenuButton.setAttribute('aria-expanded',open);
});
document.addEventListener('click',(event) => {
  if (!appMenu?.contains(event.target) && event.target !== appMenuButton) {
    appMenu.hidden = true;
    appMenuButton?.setAttribute('aria-expanded','false');
  }
});

// 先載入 JSON 並驗證儲存狀態，再等待圖表函式庫完成初始化。
const importButton = document.getElementById('importButton');
const importFile = document.getElementById('importFile');
importButton?.addEventListener('click',() => importFile.click());
importFile?.addEventListener('change',async (event) => {
  const file = event.target.files?.[0];
  if (!file) return;
  const text = await file.text();
  const parsed = JSON.parse(text);
  saveRadarData(parsed);
  location.reload();
});

const workspace = loadRadarWorkspace();
if (Object.keys(workspace.factions).length > 0){
  const runtimeData = transformWorkspaceToRuntimeData(workspace);
  startApp(runtimeData);
}else{
  loadRadarData().then((data) => {
    saveRadarWorkspace(transformRuntimeDataToWorkspace(data));
    startApp(data);
  })
  .catch((error) =>
    showErrorFallback('無法載入雷達資料...',error)
  );
}