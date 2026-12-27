import {createEditorField,renderEntityListView,renderEntityDetailView} from './editorPanel.js';

export function renderFactionsEditor(data,state,handlers) {
    // 0. fections selecter or add new fections
    const editorBody = document.getElementById('editorContent');
    if (!editorBody) return;
    editorBody.replaceChildren();
    // state.activeFactionId = id;
    if (!state.activeFactionId &&data.factions.length){
        state.activeFactionId = data.factions[0].definition.id;
    }
    // Faction [ xx ▼ ] [+ Add] [- Delete ]
    const selectorRow = document.createElement('div');
    selectorRow.className = 'faction-editor-selector';
    const selector = document.createElement('select');
    data.factions.forEach((faction) => {
        const option = document.createElement('option');
        option.value = faction.definition.id;
        option.textContent = faction.definition.name;
        selector.appendChild(option);
    });
    selector.value = state.activeFactionId || data.factions[0].definition.id;
    selector.addEventListener('change',() => handlers.onChangeFaction(selector.value));

    const addButton = document.createElement('button');
    addButton.className = 'editor-button';
    addButton.textContent = '+ Add';
    addButton.addEventListener('click',() => handlers.onAddFaction());

    const deleteButton = document.createElement('button');
    deleteButton.className = 'editor-button';
    deleteButton.textContent = '- Delete';
    deleteButton.addEventListener('click',() => handlers.onDeleteFaction());

    selectorRow.replaceChildren(selector,addButton,deleteButton);

    // [基本資料] [分支] [階位] [顯示名稱]
    const tabs = document.createElement('div');
    tabs.className = 'faction-editor-tabs';
    [ ['basic','基本資料'], ['branches','分支'], ['classes','階位']].forEach(([id,label]) => {
        const button = document.createElement('button');
        button.className = 'faction-editor-tab';
        button.setAttribute('aria-selected',state.activeFactionEditorTab === id? 'true': 'false');
        button.textContent = label;
        button.addEventListener('click',() => handlers.onChangeFactionEditorTab(id));
        tabs.appendChild(button);
    });
    // (editor content)
    const content = document.createElement('div');
    content.className = 'faction-editor-content';
    const faction = data.factions.find(item => item.definition.id === state.activeFactionId);
    if(false){
        console.log('activeFactionId',state.activeFactionId);
        console.log('available',data.factions.map(item =>item.definition.id));
        console.log('found faction',faction);
    }
    switch (state.activeFactionEditorTab){
        case 'basic':
            renderFactionBasicInfo(faction,content,handlers);
            break;
        case 'branches':
            renderBranchManagement(faction,state,handlers,content);
            break;
        case 'classes':
            renderClassManagement(faction, state, handlers, content, data.systemConfig?.limits);
            break;
    }
    editorBody.append(selectorRow,tabs,content);
}

export function renderFactionBasicInfo(faction,content,handlers = {}){
    content.replaceChildren();
    if (!faction?.definition) return content;

    const def = faction.definition;
    const section = document.createElement('div');
    section.className = 'faction-editor-content';

    const idField = createEditorField('ID', def.id);
    idField.input.addEventListener('change', () => {
        const nextId = idField.input.value.trim();
        if (!nextId) {
            idField.input.value = def.id;
            return;
        }
        handlers.onUpdateFactionField?.(def.id, 'id', nextId);
    });

    const nameField = createEditorField('Profile Name', def.name);
    nameField.input.addEventListener('input', () => {
        handlers.onUpdateFactionField?.(def.id, 'name', nameField.input.value);
    });

    const colorField = createEditorField('Color', def.colorIndex, {
        type: 'number',
        min: 0,
        max: 9,
        step: 1
    });
    colorField.input.addEventListener('input', () => {
        const parsed = Number(colorField.input.value);
        if (Number.isFinite(parsed)) {
            handlers.onUpdateFactionField?.(def.id, 'colorIndex', parsed);
        }
    });

    const descriptionField = document.createElement('label');
    descriptionField.className = 'faction-basic-field';
    const descriptionTitle = document.createElement('span');
    descriptionTitle.textContent = 'Description';
    const textarea = document.createElement('textarea');
    textarea.value = faction.definition.desc || '';
    textarea.addEventListener('input', () => {
        handlers.onUpdateFactionField?.(def.id, 'desc', textarea.value);
    });
    descriptionField.append(descriptionTitle,textarea);

    section.append(idField.wrapper, nameField.wrapper, colorField.wrapper, descriptionField);
    content.appendChild(section);
    return content;
}

function createField(label,value){
    const wrapper = document.createElement('label');
    wrapper.className = 'faction-basic-field';
    const title = document.createElement('span');
    title.textContent = label;
    const input = document.createElement('input');
    input.value = value ?? '';
    wrapper.append(title,input);
    return wrapper;
}

function renderBranchManagement(faction, state, handlers, content) {
    const branches = faction.definition.branches || [];
    if (!state.activeBranchId) {
        renderEntityListView(content, {
            items: branches,
            addLabel: '+ Add Branch',
            onSelect: handlers.onSelectBranch,
            onDelete: handlers.onDeleteBranch,
            onAdd: handlers.onAddBranch
        });
        return;
    }

    const branch = branches.find((item) => item.id === state.activeBranchId);
    if (!branch) {
        state.activeBranchId = null;
        renderEntityListView(content, {
            items: branches,
            addLabel: '+ Add Branch',
            onSelect: handlers.onSelectBranch,
            onDelete: handlers.onDeleteBranch,
            onAdd: handlers.onAddBranch
        });
        return;
    }

    renderEntityDetailView(content, {
        primaryField: {
            label: 'Name',
            value: branch.name,
            onInput: (val) => handlers.onUpdateBranchField?.(branch.id, 'name', val)
        },
        fields: [
            {
                label: 'ID',
                value: branch.id,
                onChange: (val, input) => {
                    const trimmed = val.trim();
                    if (!trimmed) {
                        input.value = branch.id;
                        return;
                    }
                    handlers.onUpdateBranchField?.(branch.id, 'id', trimmed);
                }
            }
        ],
        description: {
            label: 'Description',
            value: branch.desc || '',
            onInput: (val) => handlers.onUpdateBranchField?.(branch.id, 'desc', val)
        },
        backLabel: 'Back To List',
        onBack: handlers.onBackToBranchList
    });
}

function renderBranchList(branches,handlers,content){
    content.replaceChildren();
    const list = document.createElement('div');
    list.className = 'branch-list';
    branches.forEach((branch) => {
        const row = document.createElement('div');
        row.className = 'branch-row';

        const name = document.createElement('button');
        name.className = 'editor-button';
        name.textContent = branch.name;
        name.addEventListener('click',() => handlers.onSelectBranch(branch.id));

        const del = document.createElement('button');
        del.className = 'editor-button';
        del.textContent = 'Delete';
        del.addEventListener('click',() => handlers.onDeleteBranch(branch.id));

        row.append(name,del);
        list.appendChild(row);
    });
    const addButton = document.createElement('button');
    addButton.className = 'editor-button';
    addButton.textContent = '+ Add Branch';
    addButton.addEventListener('click',() => handlers.onAddBranch());
    content.append(list,addButton);
}

function renderBranchDetail(branch,handlers,content){
    content.replaceChildren();
    const detail = document.createElement('div');
    detail.className = 'branch-detail';
    detail.append(
        createField('Name',branch.name),
        createField('ID',branch.id)
    );
    const descriptionField = document.createElement('label');
    descriptionField.className = 'faction-basic-field';
    const title = document.createElement('span');
    title.textContent = 'Description';
    const textarea = document.createElement('textarea');
    textarea.value = branch.desc || '';
    descriptionField.append(title,textarea);
    const backButton = document.createElement('button');
    backButton.className = 'editor-button';
    backButton.textContent = 'Back To List';
    backButton.addEventListener('click',handlers.onBackToBranchList);
    detail.append(descriptionField,backButton);
    content.appendChild(detail);
}

function renderClassManagement(faction, state, handlers, content, limits = {}) {
    const classes = faction.definition.classes || [];
    if (!state.activeClassId) {
        renderEntityListView(content, {
            items: classes,
            addLabel: '+ Add Class',
            onSelect: handlers.onSelectClass,
            onDelete: handlers.onDeleteClass,
            onAdd: handlers.onAddClass
        });
        return;
    }

    const classItem = classes.find((item) => item.id === state.activeClassId);
    if (!classItem) {
        state.activeClassId = null;
        renderEntityListView(content, {
            items: classes,
            addLabel: '+ Add Class',
            onSelect: handlers.onSelectClass,
            onDelete: handlers.onDeleteClass,
            onAdd: handlers.onAddClass
        });
        return;
    }

    renderEntityDetailView(content, {
        primaryField: {
            label: 'Name',
            value: classItem.name,
            onInput: (val) => handlers.onUpdateClassField?.(classItem.id, 'name', val)
        },
        fields: [
            {
                label: 'ID',
                value: classItem.id,
                onChange: (val, input) => {
                    const trimmed = val.trim();
                    if (!trimmed) {
                        input.value = classItem.id;
                        return;
                    }
                    handlers.onUpdateClassField?.(classItem.id, 'id', trimmed);
                }
            },
            {
                label: 'Height',
                value: classItem.height ?? limits.classHeightMin ?? 1,
                options: {
                    type: 'number',
                    min: limits.classHeightMin ?? 1,
                    max: limits.classHeightMax ?? 12,
                    step: limits.classHeightStep ?? 1
                },
                onInput: (val) => {
                    const parsed = Number(val);
                    if (Number.isFinite(parsed)) {
                        handlers.onUpdateClassField?.(classItem.id, 'height', parsed);
                    }
                }
            }
        ],
        description: {
            label: 'Description',
            value: classItem.desc || '',
            onInput: (val) => handlers.onUpdateClassField?.(classItem.id, 'desc', val)
        },
        backLabel: 'Back to List',
        onBack: handlers.onBackToClassList
    });
}

function renderClassList(classes, handlers, content) {
    content.replaceChildren();
    const list = document.createElement('div');
    list.className = 'branch-list';

    classes.forEach((classItem) => {
        const row = document.createElement('div');
        row.className = 'branch-row';

        const nameBtn = document.createElement('button');
        nameBtn.type = 'button';
        nameBtn.className = 'editor-button';
        nameBtn.textContent = classItem.name;
        nameBtn.addEventListener('click', () => handlers.onSelectClass(classItem.id));

        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'editor-button';
        delBtn.textContent = 'Delete';
        delBtn.addEventListener('click', () => handlers.onDeleteClass(classItem.id));

        row.append(nameBtn, delBtn);
        list.appendChild(row);
    });

    const addButton = document.createElement('button');
    addButton.type = 'button';
    addButton.className = 'editor-button';
    addButton.textContent = '+ Add Class';
    addButton.addEventListener('click', () => handlers.onAddClass());

    content.append(list, addButton);
}

function renderClassDetail(classItem, handlers, content) {
    content.replaceChildren();
    const detail = document.createElement('div');
    detail.className = 'branch-detail';

    // Top row: Name [侯爵]   [Back to List]
    const topRow = document.createElement('div');
    topRow.className = 'faction-editor-selector';

    const nameField = createField('Name', classItem.name);
    const nameInput = nameField.querySelector('input');
    nameInput.addEventListener('input', () => {
        handlers.onUpdateClassField(classItem.id, 'name', nameInput.value);
    });

    const backButton = document.createElement('button');
    backButton.type = 'button';
    backButton.className = 'editor-button';
    backButton.textContent = 'Back to List';
    backButton.addEventListener('click', handlers.onBackToClassList);

    topRow.append(nameField, backButton);

    // ID [blood-marquis]
    const idField = createField('ID', classItem.id);
    const idInput = idField.querySelector('input');
    idInput.addEventListener('change', () => {
        const nextId = idInput.value.trim();
        if (!nextId) {
            idInput.value = classItem.id;
            return;
        }
        handlers.onUpdateClassField(classItem.id, 'id', nextId);
    });

    // Height [9]
    const heightField = createField('Height', classItem.height ?? 1);
    const heightInput = heightField.querySelector('input');
    heightInput.type = 'number';
    heightInput.min = '1';
    heightInput.max = '12';
    heightInput.step = '1';
    heightInput.addEventListener('input', () => {
        const parsed = Number(heightInput.value);
        if (Number.isFinite(parsed)) {
            handlers.onUpdateClassField(classItem.id, 'height', parsed);
        }
    });

    // Description [...]
    const descriptionField = document.createElement('label');
    descriptionField.className = 'faction-basic-field';
    const title = document.createElement('span');
    title.textContent = 'Description';
    const textarea = document.createElement('textarea');
    textarea.value = classItem.desc || '';
    textarea.addEventListener('input', () => {
        handlers.onUpdateClassField(classItem.id, 'desc', textarea.value);
    });
    descriptionField.append(title, textarea);

    detail.append(topRow, idField, heightField, descriptionField);
    content.appendChild(detail);
}
