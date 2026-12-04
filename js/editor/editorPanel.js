import { renderScoreEditor } from './scoreEditor.js';
import { renderFactionsEditor } from './factionsEditor.js';
import { renderMetricsEditor } from './metricsEditor.js';

export function renderEditor(data,state,handlers){
    // console.log('renderEditor', state.editorOpen);
    // console.log(state.activeEditorTab);
    const modeTabs = document.getElementById('editorModeTabs');
    if (modeTabs) {
        modeTabs.replaceChildren(createEditorModeTabs(state,handlers));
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

export function createEditorModeTabs(state,handlers){
    const tabs = document.createElement('div');
    tabs.className = 'editor-mode-tabs';
    [['scores', '分數'],['metrics', '指標'],['factions', '體系']].forEach(([id,label]) => {
        const button = document.createElement('button');
        button.textContent = label;
        button.className = 'editor-mode-tab';
        button.setAttribute('aria-selected',state.activeEditorTab === id? 'true': 'false');
        button.addEventListener('click',() => handlers.onChangeEditorTab(id));
        tabs.appendChild(button);
    });
    return tabs;
}