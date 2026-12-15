import { renderScoreEditor } from './scoreEditor.js';
import { renderFactionsEditor } from './factionsEditor.js';
import { renderMetricsEditor } from './metricsEditor.js';

export function renderEditor(data,state,handlers){
    // console.log("renderEditor");
    const panel = document.getElementById('editorPanel');
    const layout = document.getElementById('dashboardLayout');
    const toggle = document.getElementById('editorToggle');
    const profileTabs = document.getElementById('editorTabs');
    if (!panel || !layout || !toggle) return;

    panel.hidden = !state.editorOpen;
    layout.classList.toggle('is-editor-open', state.editorOpen);
    toggle.setAttribute('aria-expanded', state.editorOpen ? 'true' : 'false');
    toggle.classList.toggle('is-active', state.editorOpen);

    const modeTabs = document.getElementById('editorModeTabs');
    if (modeTabs) {
        renderEditorModeTabs(state,handlers)
    }

    const currentMode = state.activeEditorTab || 'scores';
    if (profileTabs) {
        const isScoreMode = currentMode === 'scores';
        profileTabs.hidden = !isScoreMode;
        if (!isScoreMode) {
            profileTabs.replaceChildren();
        }
    }

    switch (state.activeEditorTab){
        case 'metrics':
            renderMetricsEditor(data,state,handlers);
            break;
        case 'factions':
            renderFactionsEditor(data,state,handlers);
            break;
        default :
            renderScoreEditor(data,state,handlers);
            break;
    }
    const dirtyNotice = document.getElementById('dirtyNotice');
    const saveButton = document.getElementById('saveButton');
    const discardButton = document.getElementById('discardButton');
    if (dirtyNotice) dirtyNotice.hidden = !state.hasUnsavedChanges;
    if (saveButton) {
        saveButton.disabled = !state.hasUnsavedChanges;
        saveButton.onclick = handlers.onSaveChanges;
    }
    if (discardButton) {
        discardButton.disabled = !state.hasUnsavedChanges;
        discardButton.onclick = handlers.onDiscardChanges;
    }
}

export function renderEditorModeTabs(state,handlers){
    // console.log("renderEditorModeTabs");
    const scoreTab = document.getElementById('scoreModeTab');
    scoreTab?.setAttribute('aria-selected',state.activeEditorTab === 'scores');
    scoreTab.onclick = () => handlers.onChangeEditorTab('scores');

    const metricTab = document.getElementById('metricModeTab');
    metricTab?.setAttribute('aria-selected',state.activeEditorTab === 'metrics');
    metricTab.onclick = () => handlers.onChangeEditorTab('metrics');

    const factionTab = document.getElementById('factionModeTab');
    factionTab?.setAttribute('aria-selected',state.activeEditorTab === 'factions');
    factionTab.onclick = () => handlers.onChangeEditorTab('factions');
}