import { getProfileKey } from '../data/profiles.js';
import { saveUserState } from '../core/storage.js';
import { updateRadarChart } from '../chart/radarChart.js';
import { renderChartNavigation, renderControls } from '../controls/controls.js';
import { renderEditor } from '../editor/editorPanel.js';

export function syncState(data,state,handlers,returnToOverview,{renderControls: shouldRenderControls = true,renderEditor: shouldRenderEditor = true} = {}){
    const activeProfileKeys = state.activeProfiles.map((profile) =>
        getProfileKey(profile.factionId,profile.branchId,profile.classId)
    );
    if (!activeProfileKeys.includes(state.editingProfileKey)) {
        state.editingProfileKey = activeProfileKeys[0] || null;
    }
    saveUserState(state);
    updateRadarChart(data, state);
    if (shouldRenderControls) {
        renderControls(data, state, handlers);
    }
    renderChartNavigation(data,state,returnToOverview);
    if (shouldRenderEditor) {
        renderEditor(data,state,handlers);
    }
}

// export function createStateHandlers(data,state,sync){
//     return {
//         onChangeProfile(index, profile) {
//             const duplicate = state.activeProfiles.some((active, activeIndex) =>
//               activeIndex !== index &&
//               active.factionId === profile.factionId &&
//               active.branchId === profile.branchId &&
//               active.classId === profile.classId);
//             if (duplicate) {
//               const notice = document.getElementById('profileNotice');
//               if (notice) notice.textContent = '這組體系、分支與階位已在其他比較卡片中。';
//               renderControls(data, state, handlers);
//               return;
//             }
//             const notice = document.getElementById('profileNotice');
//             if (notice) notice.textContent = '';
//             state.activeProfiles[index] = profile;
//             sync();
//           },
//           onAddProfile(profile) {
//             if (state.activeProfiles.length >= data.systemConfig.limits.maxSelectedProfiles) return;
//             state.activeProfiles.push({
//               factionId: profile.factionId,
//               branchId: profile.branchId,
//               classId: profile.classId
//             });
//             sync();
//           },
//           onRemoveProfile(index) {
//             state.activeProfiles.splice(index, 1);
//             sync();
//           },
//           onToggleMetric(metricId) {
//             const isEnabled = state.enabledMetrics.includes(metricId);
//             state.enabledMetrics = isEnabled
//               ? state.enabledMetrics.filter((id) => id !== metricId)
//               : [...state.enabledMetrics, metricId];
//             if (!state.enabledMetrics.includes(state.selectedMetricId)) {
//               state.selectedMetricId = null;
//             }
//             sync();
//           },
//           onSelectMetric(metricId) {
//             state.selectedMetricId = metricId;
//             sync();
//           },
//           onToggleAllSubMetrics() {
//             state.showAllSubMetrics = !state.showAllSubMetrics;
//             state.selectedMetricId = null;
//             sync();
//           },
//           onToggleEditor() {
//             state.editorOpen = !state.editorOpen;
//             sync();
//           },
//           onChangeEditorTab(tabId) {
//             state.activeEditorTab = tabId;
//             sync();
//           },
//           onSelectEditorProfile(profileKey) {
//             state.editingProfileKey = profileKey;
//             saveUserState(state);
//             renderEditor(data, state, handlers);
//           },
//           onChangeScore(profile, metricId, subMetricId, value) {
//             const profileKey = getProfileKey(profile.factionId, profile.branchId, profile.classId);
//             if (!state.scoreOverrides[profileKey]) state.scoreOverrides[profileKey] = {};
//             if (!state.scoreOverrides[profileKey][metricId]) {
//               state.scoreOverrides[profileKey][metricId] = { subMetrics: {} };
//             }
//             state.scoreOverrides[profileKey][metricId].subMetrics[subMetricId] = value;
//             sync({ renderControls: false, renderEditor: false });
//           },
//           onResetScores(profileKey) {
//             delete state.scoreOverrides[profileKey];
//             sync();
//           }
//     };
// }