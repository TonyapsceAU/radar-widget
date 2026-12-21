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

function waitForChart(data, state, tries = 100) {
  if (typeof window.Chart !== 'undefined') {
    Promise.resolve()
      .then(() => document.fonts.ready)
      .then(() => {
        // 控制項事件交由處理器修改狀態，再透過共用流程同步整個介面。
        const handlers = {
          onChangeProfile(index, profile) {
            const duplicate = state.activeProfiles.some((active, activeIndex) =>
              activeIndex !== index &&
              active.factionId === profile.factionId &&
              active.branchId === profile.branchId &&
              active.classId === profile.classId);
            if (duplicate) {
              const notice = document.getElementById('profileNotice');
              if (notice) notice.textContent = '這組體系、分支與階位已在其他比較卡片中。';
              renderControls(data, state, handlers);
              return;
            }
            const notice = document.getElementById('profileNotice');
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
          onToggleEditor() {
            state.editorOpen = !state.editorOpen;
            handleStateChange();
          },
          onChangeEditorTab(tabId) {
            state.activeEditorTab = tabId;
            state.activeBranchId = null;
            state.activeClassId = null;
            state.activeMetricId = null;
            state.activeSubMetricId = null;
            handleStateChange();
          },
          onSelectEditorProfile(profileKey) {
            state.editingProfileKey = profileKey;
            saveUserState(state);
            renderEditor(data, state, handlers);
          },
          onChangeScore(profile, metricId, subMetricId, value) {
            const profileKey = getProfileKey(profile.factionId, profile.branchId, profile.classId);
            if (!state.scoreOverrides[profileKey]) state.scoreOverrides[profileKey] = {};
            if (!state.scoreOverrides[profileKey][metricId]) {
              state.scoreOverrides[profileKey][metricId] = { subMetrics: {} };
            }
            state.scoreOverrides[profileKey][metricId].subMetrics[subMetricId] = value;
            markDirty()
            handleStateChange({ renderControls: false, renderEditor: false });
            updateDirtyUi();
          },
          onResetScores(profileKey) {
            delete state.scoreOverrides[profileKey];
            handleStateChange();
          },
          onChangeFaction(factionId) {
            state.activeFactionId = factionId;
            state.activeBranchId = null;
            state.activeClassId = null;
            handleStateChange();
          },
          onChangeFactionEditorTab(tab) {
            state.activeFactionEditorTab = tab;
            state.activeBranchId = null;
            state.activeClassId = null;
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
            // Check if only 1 faction left
            if (data.factions.length <= 1) {
              alert('至少需要保留一個。');
              return;
            }
            // Show confirmation dialog
            const currentId = state.activeFactionId;
            const currentFaction = data.factions.find(faction => faction.definition.id === currentId);
            const confirmed = window.confirm(`確定刪除「${currentFaction?.definition?.name ?? currentId}」？`);
            if (!confirmed) {
              return;
            }
            // Remove from memory
            const currentIndex = data.factions.findIndex(faction => faction.definition.id === currentId);
            data.factions = data.factions.filter(faction => faction.definition.id !== currentId);
            // Select next faction
            const fallbackFaction = data.factions[Math.min(currentIndex,data.factions.length - 1)];
            state.activeFactionId = fallbackFaction.definition.id;
            // Switch to 基本資料
            state.activeFactionEditorTab = 'basic';
            // Re-render
            markDirty();
            handleStateChange();
          },
          onAddFaction() {
            const id = `new-faction-${Date.now()}`;
            const defaultBranchId = 'default';
            const defaultClassId = 'default-class';
            const defaultClassName = '預設階位';
            const defaultMetricsScores = createDefaultMetricsScores(data.metrics);
            const newFaction = {
              definition: {
                id,
                name: '新體系',
                colorIndex: 1,
                desc: '',
                branches: [{ id: defaultBranchId, name: 'Default', desc: '' }],
                classes: [{id: defaultClassId,name: defaultClassName,height: 1,desc: ''}],
                ProfileNames: {[defaultClassId]: defaultClassName}
              },
              scores:{
                version: 1,
                factionId: id,
                branches: {
                  [defaultBranchId]:{
                    classes: {[defaultClassId]: {metrics: defaultMetricsScores}}
                  }
                }
              }
            };
            data.factions.push(newFaction);
            state.activeFactionId = id;
            state.activeFactionEditorTab = 'basic';
            markDirty();
            handleStateChange();
          },
          onSelectBranch(branchId){
            state.activeBranchId = branchId;
            handleStateChange();
          },
          onBackToBranchList(){
            state.activeBranchId = null;
            handleStateChange();
          },
          onAddBranch() {
            const faction = data.factions.find((item) => item.definition.id === state.activeFactionId);
            if (!faction) return;
            const branch = {
              id: `branch-${Date.now()}`,
              name: 'New Branch',
              desc: ''
            };
            faction.definition.branches = faction.definition.branches || [];
            faction.definition.branches.push(branch);
            faction.scores = faction.scores || { version: 1, factionId: faction.definition.id, branches: {} };
            faction.scores.branches = faction.scores.branches || {};
            if (!faction.scores.branches[branch.id]) {
              const classEntries = Object.fromEntries(
                (faction.definition.classes || []).map((cls) => [
                  cls.id,
                  { metrics: createDefaultMetricsScores(data.metrics) }
                ])
              );
              faction.scores.branches[branch.id] = { classes: classEntries };
            }
            state.activeBranchId = branch.id;
            markDirty();
            handleStateChange();
          },
          onDeleteBranch(branchId){
            if(!confirm(`確定刪除「${branchId}」？`)) return;
            const faction = data.factions.find(item => item.definition.id === state.activeFactionId);
            if (!faction) return;
            faction.definition.branches = faction.definition.branches.filter(item => item.id !== branchId);
            state.activeBranchId = null;
            markDirty();
            handleStateChange();
          },
          onAddClass() {
            const faction = data.factions.find((item) => item.definition.id === state.activeFactionId);
            if (!faction) return;
            const newClass = {
              id: `class-${Date.now()}`,
              name: '新階位',
              height: 1,
              desc: ''
            };
            faction.definition.classes = faction.definition.classes || [];
            faction.definition.classes.push(newClass);

            // 同步補齊各分支下新階位的預設 0 分指標結構
            faction.scores = faction.scores || { version: 1, factionId: faction.definition.id, branches: {} };
            faction.scores.branches = faction.scores.branches || {};
            (faction.definition.branches || []).forEach((branch) => {
              if (!faction.scores.branches[branch.id]) {
                faction.scores.branches[branch.id] = { classes: {} };
              }
              faction.scores.branches[branch.id].classes = faction.scores.branches[branch.id].classes || {};
              faction.scores.branches[branch.id].classes[newClass.id] = {
                metrics: createDefaultMetricsScores(data.metrics)
              };
            });

            state.activeClassId = newClass.id;
            markDirty();
            handleStateChange();
          },
          onDeleteClass(classId) {
            const faction = data.factions.find((item) => item.definition.id === state.activeFactionId);
            if (!faction) return;
            const target = (faction.definition.classes || []).find((item) => item.id === classId);
            if (!window.confirm(`確定刪除「${target?.name ?? classId}」？`)) return;

            faction.definition.classes = (faction.definition.classes || []).filter((item) => item.id !== classId);

            // 同步移除各分支下該階位的分數
            Object.values(faction.scores?.branches || {}).forEach((branchScores) => {
              if (branchScores.classes) {
                delete branchScores.classes[classId];
              }
            });

            // 移除比較卡片中用到此階位的項目
            state.activeProfiles = state.activeProfiles.filter(
              (profile) => !(profile.factionId === faction.definition.id && profile.classId === classId)
            );
            if (state.activeClassId === classId) {
              state.activeClassId = null;
            }

            markDirty();
            handleStateChange();
          },
          onUpdateFactionField(factionId, field, value) {
            const faction = data.factions.find((item) => item.definition.id === factionId);
            if (!faction) return;
            const def = faction.definition;
            if (field === 'id') {
              if (value === factionId) return;
              if (data.factions.some((item) => item.definition.id === value)) {
                alert(`體系 ID「${value}」已存在。`);
                handleStateChange();
                return;
              }
              def.id = value;
              if (faction.scores) {
                faction.scores.factionId = value;
              }
              state.activeProfiles.forEach((profile) => {
                if (profile.factionId === factionId) {
                  profile.factionId = value;
                }
              });
              if (state.activeFactionId === factionId) {
                state.activeFactionId = value;
              }
              markDirty();
              handleStateChange();
              return;
            }

            def[field] = value;
            markDirty();
            handleStateChange({ renderEditor: false });
            const dirtyNotice = document.getElementById('dirtyNotice');
            const saveButton = document.getElementById('saveButton');
            const discardButton = document.getElementById('discardButton');
            if (dirtyNotice) dirtyNotice.hidden = false;
            if (saveButton) saveButton.disabled = false;
            if (discardButton) discardButton.disabled = false;
          },
          onUpdateClassField(classId, field, value) {
            const faction = data.factions.find((item) => item.definition.id === state.activeFactionId);
            if (!faction) return;
            const classes = faction.definition.classes || [];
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
              // 同步搬移 scores 中的 classId 鍵名
              Object.values(faction.scores?.branches || {}).forEach((branchScores) => {
                if (branchScores.classes && branchScores.classes[classId]) {
                  branchScores.classes[value] = branchScores.classes[classId];
                  delete branchScores.classes[classId];
                }
              });
              // 同步更新比較卡片中的 classId
              state.activeProfiles.forEach((profile) => {
                if (profile.factionId === faction.definition.id && profile.classId === classId) {
                  profile.classId = value;
                }
              });
              state.activeClassId = value;
              markDirty();
              handleStateChange();
              return;
            }

            target[field] = value;
            markDirty();
            // 輸入文字時只更新儲存提示與雷達圖/控制項，避免重繪整個表單導致輸入框失焦
            handleStateChange({ renderEditor: false });
            const dirtyNotice = document.getElementById('dirtyNotice');
            const saveButton = document.getElementById('saveButton');
            const discardButton = document.getElementById('discardButton');
            if (dirtyNotice) dirtyNotice.hidden = false;
            if (saveButton) saveButton.disabled = false;
            if (discardButton) discardButton.disabled = false;
          },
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
            const newMetric = {
              id,
              name: '新主指標',
              desc: '',
              weight: 1,
              enabled: true,
              subMetrics: [
                {
                  id: defaultSubId,
                  name: '預設次級指標',
                  desc: '',
                  weight: 1
                }
              ]
            };

            data.metrics.push(newMetric);

            // 同步為現有各體系、分支與階位建立預設 0 分的次級指標紀錄
            (data.factions || []).forEach((faction) => {
              const factionId = faction?.definition?.id;
              if (!factionId) return;
              faction.scores = faction.scores || { version: 1, factionId, branches: {} };
              faction.scores.branches = faction.scores.branches || {};
              (faction.definition?.branches || []).forEach((branch) => {
                faction.scores.branches[branch.id] = faction.scores.branches[branch.id] || { classes: {} };
                faction.scores.branches[branch.id].classes = faction.scores.branches[branch.id].classes || {};
                (faction.definition?.classes || []).forEach((cls) => {
                  faction.scores.branches[branch.id].classes[cls.id] =
                    faction.scores.branches[branch.id].classes[cls.id] || { metrics: {} };
                  faction.scores.branches[branch.id].classes[cls.id].metrics =
                    faction.scores.branches[branch.id].classes[cls.id].metrics || {};
                  faction.scores.branches[branch.id].classes[cls.id].metrics[id] = {
                    subMetrics: { [defaultSubId]: 0 }
                  };
                });
              });
            });

            if (!state.enabledMetrics.includes(id)) {
              state.enabledMetrics.push(id);
            }
            state.activeMetricId = id;
            state.activeSubMetricId = null;
            markDirty();
            handleStateChange();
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
            if (state.selectedMetricId === metricId) {
              state.selectedMetricId = null;
            }
            if (state.activeMetricId === metricId) {
              state.activeMetricId = null;
              state.activeSubMetricId = null;
            }
            Object.values(state.scoreOverrides || {}).forEach((overrides) => {
              if (overrides && metricId in overrides) {
                delete overrides[metricId];
              }
            });
            data.factions.forEach((faction) => {
              Object.values(faction.scores?.branches || {}).forEach((branchScores) => {
                Object.values(branchScores.classes || {}).forEach((classScores) => {
                  if (classScores.metrics && metricId in classScores.metrics) {
                    delete classScores.metrics[metricId];
                  }
                });
              });
            });

            markDirty();
            handleStateChange();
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
              if (state.selectedMetricId === metricId) {
                state.selectedMetricId = value;
              }
              if (state.activeMetricId === metricId) {
                state.activeMetricId = value;
              }
              Object.values(state.scoreOverrides || {}).forEach((overrides) => {
                if (overrides && metricId in overrides) {
                  overrides[value] = overrides[metricId];
                  delete overrides[metricId];
                }
              });
              data.factions.forEach((faction) => {
                Object.values(faction.scores?.branches || {}).forEach((branchScores) => {
                  Object.values(branchScores.classes || {}).forEach((classScores) => {
                    if (classScores.metrics && metricId in classScores.metrics) {
                      classScores.metrics[value] = classScores.metrics[metricId];
                      delete classScores.metrics[metricId];
                    }
                  });
                });
              });
              markDirty();
              handleStateChange();
              return;
            }

            metric[field] = value;
            markDirty();
            handleStateChange({ renderEditor: false });
            const dirtyNotice = document.getElementById('dirtyNotice');
            const saveButton = document.getElementById('saveButton');
            const discardButton = document.getElementById('discardButton');
            if (dirtyNotice) dirtyNotice.hidden = false;
            if (saveButton) saveButton.disabled = false;
            if (discardButton) discardButton.disabled = false;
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
            metric.subMetrics = metric.subMetrics || [];
            const subId = `sub-metric-${Date.now()}`;
            metric.subMetrics.push({
              id: subId,
              name: '新次級指標',
              desc: '',
              weight: 0.25
            });
            state.activeSubMetricId = subId;
            markDirty();
            handleStateChange();
          },
          onDeleteSubMetricItem(metricId, subMetricId) {
            const metric = data.metrics.find((item) => item.id === metricId);
            if (!metric) return;
            const target = (metric.subMetrics || []).find((item) => item.id === subMetricId);
            if (!window.confirm(`確定刪除次級指標「${target?.name ?? subMetricId}」？`)) return;

            metric.subMetrics = (metric.subMetrics || []).filter((item) => item.id !== subMetricId);
            if (state.activeSubMetricId === subMetricId) {
              state.activeSubMetricId = null;
            }
            Object.values(state.scoreOverrides || {}).forEach((overrides) => {
              const subMap = overrides?.[metricId]?.subMetrics;
              if (subMap && subMetricId in subMap) {
                delete subMap[subMetricId];
              }
            });
            data.factions.forEach((faction) => {
              Object.values(faction.scores?.branches || {}).forEach((branchScores) => {
                Object.values(branchScores.classes || {}).forEach((classScores) => {
                  const subMap = classScores.metrics?.[metricId]?.subMetrics;
                  if (subMap && subMetricId in subMap) {
                    delete subMap[subMetricId];
                  }
                });
              });
            });

            markDirty();
            handleStateChange();
          },
          onUpdateSubMetricField(metricId, subMetricId, field, value) {
            const metric = data.metrics.find((item) => item.id === metricId);
            if (!metric) return;
            const subMetrics = metric.subMetrics || [];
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
              if (state.activeSubMetricId === subMetricId) {
                state.activeSubMetricId = value;
              }
              Object.values(state.scoreOverrides || {}).forEach((overrides) => {
                const subMap = overrides?.[metricId]?.subMetrics;
                if (subMap && subMetricId in subMap) {
                  subMap[value] = subMap[subMetricId];
                  delete subMap[subMetricId];
                }
              });
              data.factions.forEach((faction) => {
                Object.values(faction.scores?.branches || {}).forEach((branchScores) => {
                  Object.values(branchScores.classes || {}).forEach((classScores) => {
                    const subMap = classScores.metrics?.[metricId]?.subMetrics;
                    if (subMap && subMetricId in subMap) {
                      subMap[value] = subMap[subMetricId];
                      delete subMap[subMetricId];
                    }
                  });
                });
              });
              markDirty();
              handleStateChange();
              return;
            }

            subMetric[field] = value;
            markDirty();
            handleStateChange({ renderEditor: false });
            const dirtyNotice = document.getElementById('dirtyNotice');
            const saveButton = document.getElementById('saveButton');
            const discardButton = document.getElementById('discardButton');
            if (dirtyNotice) dirtyNotice.hidden = false;
            if (saveButton) saveButton.disabled = false;
            if (discardButton) discardButton.disabled = false;
          },
          onSaveChanges(){
            applyScoreOverridesToRuntimeData(data, state);
            saveRadarData(transformRuntimeDataToWorkspace(data));
            state.hasUnsavedChanges = false;
            handleStateChange();
          },
          onDiscardChanges() {
            location.reload();
          },
          onToggle3dMode() {
            state.is3dMode = !state.is3dMode;
            handleStateChange();
          },
        };
        function markDirty() {
            state.hasUnsavedChanges = true;
        }
        function updateDirtyUi() {
          const dirtyNotice = document.getElementById('dirtyNotice');
          const saveButton = document.getElementById('saveButton');
          const discardButton = document.getElementById('discardButton');
          if (dirtyNotice) dirtyNotice.hidden = false;
          if (saveButton) saveButton.disabled = false;
          if (discardButton) discardButton.disabled = false;
        }
        function returnToOverview() {
          state.selectedMetricId = null;
          state.showAllSubMetrics = false;
          handleStateChange();
        }
        function applyNextState(nextState) {
          Object.assign(state, nextState);
          handleStateChange();
        }
        function handleStateChange(options = {}) {
          syncState(data, state, handlers, returnToOverview, options);
          sync3dView(data, state);
        }
        const toggle3dButton = document.getElementById('toggle3dMode');
        if (toggle3dButton) {
          toggle3dButton.addEventListener('click', handlers.onToggle3dMode);
        } 

        const toggle3dLabelsButton = document.getElementById('toggle3dLabels');
        if (toggle3dLabelsButton) {
          toggle3dLabelsButton?.addEventListener('click', () => {
            state.show3dLabels = state.show3dLabels === false ? true : false;
            setRadar3DLabelsVisible(state.show3dLabels);
            sync3dView(data, state);
          });
        }

        function sync3dView(data, state) {
          const enabled3d = Boolean(state.is3dMode);
          const canvas2d = document.getElementById('radarCanvas');
          const legend2d = document.getElementById('radarLegend');
          const container3d = document.getElementById('radar3dContainer');
          const btn3d = document.getElementById('toggle3dMode');
          const controlsDeck = document.querySelector('.controls-deck');
          const labelsVisible = state.show3dLabels !== false;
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

          if (enabled3d) {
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
          } else {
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
          }
        }

        initRadarChart(data, state, renderTacticalBanner, handlers.onSelectMetric);
        const expandButton = document.getElementById('chartExpand');
        if (expandButton) expandButton.addEventListener('click', handlers.onToggleAllSubMetrics);
        const editorToggle = document.getElementById('editorToggle');
        if (editorToggle) {
            editorToggle.addEventListener('click',handlers.onToggleEditor);
        }
        const editorClose = document.getElementById('editorClose');
        if (editorClose) {
          editorClose.addEventListener('click',handlers.onToggleEditor);
        }
        const themeToggle = document.getElementById('themeToggle');
        if (themeToggle) {
          themeToggle.addEventListener('click', () => {
            themePreference = toggleTheme(themePreference);
            updateRadarChart(data, state);
            renderControls(data, state, handlers);
            renderEditor(data, state, handlers);
          });
        }
        const exportButton = document.getElementById('exportButton');
        if (exportButton) {
          exportButton.addEventListener('click', async () => {
            if (state.hasUnsavedChanges) {
              handlers.onSaveChanges();
            } else if (!Object.keys(loadRadarWorkspace().factions || {}).length) {
              saveRadarWorkspace(transformRuntimeDataToWorkspace(data));
            }
            const latestWorkspace = loadRadarWorkspace();
            try {
              await exportWorkspaceToDirectory(latestWorkspace);
            } catch (error) {
              if (error?.name !== 'AbortError') {
                console.error('匯出資料夾失敗：', error);
                alert('匯出失敗，請確認瀏覽器具備該資料夾的寫入權限。');
              }
            }
          });
        }
        
        function ensureLatestWorkspaceSaved(data, state, handlers) {
          if (state.hasUnsavedChanges) {
            handlers.onSaveChanges();
          } else if (!Object.keys(loadRadarWorkspace().factions || {}).length) {
            saveRadarWorkspace(transformRuntimeDataToWorkspace(data));
          }
          return loadRadarWorkspace();
        }

        function closeAppMenu() {
          if (appMenu) appMenu.hidden = true;
          appMenuButton?.setAttribute('aria-expanded', 'false');
        }

        const exportMergedButton = document.getElementById('exportMergedButton');
        if (exportMergedButton) {
          exportMergedButton.addEventListener('click', () => {
            const latestWorkspace = ensureLatestWorkspaceSaved(data, state, handlers);
            exportWorkspaceAsMergedJsonFile(latestWorkspace);
            closeAppMenu();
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

        const exportImageButton = document.getElementById('exportImageButton');
        if (exportImageButton) {
          exportImageButton.addEventListener('click', () => {
            ensureLatestWorkspaceSaved(data, state, handlers);
            exportRadarCanvasImage('png');
            closeAppMenu();
          });
        }
        const exportPDFButton = document.getElementById('exportPDFButton');
        if (exportPDFButton) {
          exportPDFButton.addEventListener('click', () => {
            ensureLatestWorkspaceSaved(data, state, handlers);
            exportRadarCanvasPdf('radar-chart.pdf');
            closeAppMenu();
          });
        }

        renderControls(data, state, handlers);
        renderChartNavigation(data, state, returnToOverview);
        renderEditor(data, state, handlers);
      })
      .catch((error) => showErrorFallback('無法初始化雷達圖，請重新整理頁面。', error));
    return;
  }

  // Chart.js 由外部載入；短暫輪詢，超時則顯示明確錯誤。
  if (tries <= 0) {
    showErrorFallback('圖表函式庫載入失敗，請檢查網路後重新整理頁面。', new Error('Chart.js failed to load'));
    return;
  }
  setTimeout(() => waitForChart(data, state, tries - 1), 30);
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