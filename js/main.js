import { createDefaultState, getProfileKey, loadRadarData } from './data/profiles.js';
import { 
  loadSavedState, 
  saveUserState, 
  loadSavedRadarData, 
  saveRadarData, 
  loadRadarWorkspace,
  transformRuntimeDataToWorkspace,
  transformWorkspaceToRuntimeData,
  saveRadarWorkspace
} from './core/storage.js';
import { initRadarChart, updateRadarChart } from './chart/radarChart.js';
import { renderChartNavigation, renderControls, renderTacticalBanner } from './controls/controls.js';
import { renderEditor } from './editor/editorPanel.js';
import {initializeTheme,toggleTheme} from './core/theme.js';
import { syncState } from './core/stateManager.js';

let themePreference = initializeTheme();

function startApp(runtimeData){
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
            handleStateChange({ renderControls: false, renderEditor: false });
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
            const newFaction = {
              definition: {
                id,
                name: '新體系',
                colorIndex: 1,
                desc: '',
                branches: [{ id: defaultBranchId, name: 'Default', desc: '' }],
                classes: [],
                profileNames: {}
              },
              scores:{
                version: 1,
                factionId: id,
                branches: {[defaultBranchId]:{classes: {}}}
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
          onAddBranch(){
            const faction = data.factions.find(item => item.definition.id === state.activeFactionId);
            if (!faction) return;
            const branch = {
              id:`branch-${Date.now()}`,
              name:'New Branch',
              desc:''
            };
            faction.definition.branches = faction.definition.branches || [];
            faction.definition.branches.push(branch);
            faction.scores = faction.scores || { version: 1, factionId: faction.definition.id, branches: {} };
            faction.scores.branches = faction.scores.branches || {};
            if (!faction.scores.branches[branch.id]) {
              const classEntries = Object.fromEntries(
                (faction.definition.classes || []).map((cls) => [cls.id, { metrics: {} }])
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

            // 同步補齊各分支下的分數空物件
            faction.scores = faction.scores || { version: 1, factionId: faction.definition.id, branches: {} };
            faction.scores.branches = faction.scores.branches || {};
            (faction.definition.branches || []).forEach((branch) => {
              if (!faction.scores.branches[branch.id]) {
                faction.scores.branches[branch.id] = { classes: {} };
              }
              faction.scores.branches[branch.id].classes = faction.scores.branches[branch.id].classes || {};
              faction.scores.branches[branch.id].classes[newClass.id] = { metrics: {} };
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
          onSaveChanges(){
            saveRadarData(transformRuntimeDataToWorkspace(data));
            state.hasUnsavedChanges = false;
            handleStateChange();
          },
          onDiscardChanges() {
            location.reload();
          },
        };
        function markDirty() {
            state.hasUnsavedChanges = true;
        }
        // const handlers = createStateHandlers(data,state,handleStateChange);
        function handleStateChange(options = {}) {
          syncState(data,state,handlers,returnToOverview,options);
        }
        function returnToOverview() {
          state.selectedMetricId = null;
          state.showAllSubMetrics = false;
          handleStateChange();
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