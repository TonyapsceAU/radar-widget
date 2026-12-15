export function renderFactionsEditor(data,state,handlers) {
    // const title = document.getElementById('editorTitle');
    // if (title) {
    //     title.textContent = '體系編輯器';
    // }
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
            renderFactionBasicInfo(faction,content);
            break;
        case 'branches':
            renderBranchManagement(faction,state,handlers,content);
            break;
        case 'classes':
            content.textContent = '階位開發中';
            break;
    }
    editorBody.append(selectorRow,tabs,content);
}

export function renderFactionBasicInfo(faction,content){
    content.replaceChildren();
    const section = document.createElement('div');
    section.className = 'faction-editor-content';
    section.append(
        createField('ID',faction.definition.id),
        createField('Profile Name',faction.definition.name),
        createField('Color',faction.definition.colorIndex)
    );
    const descriptionField = document.createElement('label');
    descriptionField.className = 'faction-basic-field';
    const descriptionTitle = document.createElement('span');
    descriptionTitle.textContent = 'Description';
    const textarea = document.createElement('textarea');
    textarea.value = faction.definition.desc || '';
    descriptionField.append(descriptionTitle,textarea);
    section.appendChild(descriptionField);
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

// export function renderBranchManagement(faction,state,handlers,content){
//     content.replaceChildren();
//     const list = document.createElement('div');
//     list.className = 'branch-list';
//     if (state.activeBranchId){
//         const branch = faction.definition.branches.find(branch => branch.id === state.activeBranchId);
//         backButton.addEventListener('click',handlers.onBackToBranchList);
//     }else{
//         faction.definition.branches.forEach(branch => {
//             const row = document.createElement('div');
//             row.classNae = 'branch-row';
//             const button = document.createElement('button');
//             button.textContent = branch.name;
//             button.addEventListener('click',() =>handlers.onSelectBranch(branch.id));
//             row.appendChild(button);
//             list.appendChild(row);
//         });
//     }
//     content.appendChild(list);
// }

export function renderBranchManagement(faction,state,handlers,content){
    const branches = faction.definition.branches || [];
    if (!state.activeBranchId){
        renderBranchList(branches,handlers,content);
        return;
    }
    const branch = branches.find(branch => branch.id === state.activeBranchId);
    if (!branch) {
        state.activeBranchId = null;
        renderBranchList(branches,handlers,content);
        return;
    }
    renderBranchDetail(branch,handlers,content);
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