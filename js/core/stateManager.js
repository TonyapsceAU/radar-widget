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