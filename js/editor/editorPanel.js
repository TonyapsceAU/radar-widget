import { renderScoreEditor } from './scoreEditor.js';
import { renderFactionsEditor } from './factionsEditor.js';
import { renderMetricsEditor } from './metricsEditor.js';

export function createEditorField(labelText, value, options = {}) {
    const wrapper = document.createElement('label');
    wrapper.className = 'faction-basic-field';

    const title = document.createElement('span');
    title.textContent = labelText;

    const input = document.createElement('input');
    input.value = value ?? '';
    if (options.type) input.type = options.type;
    if (options.min !== undefined) input.min = String(options.min);
    if (options.max !== undefined) input.max = String(options.max);
    if (options.step !== undefined) input.step = String(options.step);

    wrapper.append(title, input);
    return { wrapper, input };
}

export function renderEntityListView(container, {items,addLabel,onSelect,onDelete,onAdd}){
    container.replaceChildren();

    const list = document.createElement('div');
    list.className = 'branch-list';

    items.forEach((item) => {
        const row = document.createElement('div');
        row.className = 'branch-row';

        const selectBtn = document.createElement('button');
        selectBtn.type = 'button';
        selectBtn.className = 'editor-button';
        selectBtn.textContent = item.name;
        selectBtn.addEventListener('click', () => onSelect(item.id));

        const deleteBtn = document.createElement('button');
        deleteBtn.type = 'button';
        deleteBtn.className = 'editor-button';
        deleteBtn.textContent = 'Delete';
        deleteBtn.addEventListener('click', () => onDelete(item.id));

        row.append(selectBtn, deleteBtn);
        list.appendChild(row);
    });

    const addButton = document.createElement('button');
    addButton.type = 'button';
    addButton.className = 'editor-button';
    addButton.textContent = addLabel;
    addButton.addEventListener('click', onAdd);

    container.append(list, addButton);
}

export function renderEntityDetailView(container, {primaryField,fields = [],description,backLabel = 'Back to List',onBack}){
    container.replaceChildren();

    const detail = document.createElement('div');
    detail.className = 'branch-detail';

    const topRow = document.createElement('div');
    topRow.className = 'faction-editor-selector';

    const primary = createEditorField(primaryField.label, primaryField.value, primaryField.options);
    if (primaryField.onInput) {
        primary.input.addEventListener('input', (event) => primaryField.onInput(event.target.value, primary.input));
    }
    if (primaryField.onChange) {
        primary.input.addEventListener('change', (event) => primaryField.onChange(event.target.value, primary.input));
    }

    const backButton = document.createElement('button');
    backButton.type = 'button';
    backButton.className = 'editor-button';
    backButton.textContent = backLabel;
    backButton.addEventListener('click', onBack);

    topRow.append(primary.wrapper, backButton);
    detail.appendChild(topRow);

    fields.forEach((fieldCfg) => {
        const field = createEditorField(fieldCfg.label, fieldCfg.value, fieldCfg.options);
        if (fieldCfg.onInput) {
            field.input.addEventListener('input', (event) => fieldCfg.onInput(event.target.value, field.input));
        }
        if (fieldCfg.onChange) {
            field.input.addEventListener('change', (event) => fieldCfg.onChange(event.target.value, field.input));
        }
        detail.appendChild(field.wrapper);
    });

    if (description) {
        const descriptionField = document.createElement('label');
        descriptionField.className = 'faction-basic-field';

        const title = document.createElement('span');
        title.textContent = description.label || 'Description';

        const textarea = document.createElement('textarea');
        textarea.value = description.value || '';
        if (description.onInput) {
            textarea.addEventListener('input', (event) => description.onInput(event.target.value, textarea));
        }

        descriptionField.append(title, textarea);
        detail.appendChild(descriptionField);
    }

    container.appendChild(detail);
}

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