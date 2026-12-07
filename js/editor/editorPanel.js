import { renderScoreEditor } from './scoreEditor.js';
import { renderFactionsEditor } from './factionsEditor.js';
import { renderMetricsEditor } from './metricsEditor.js';

export function renderEditor(data,state,handlers){
    // console.log("renderEditor");
    const modeTabs = document.getElementById('editorModeTabs');
    if (modeTabs) {
        renderEditorModeTabs(state,handlers)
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