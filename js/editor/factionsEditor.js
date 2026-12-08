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
    addButton.className = 'faction-editor-action';
    addButton.textContent = '+ Add';
    addButton.addEventListener('click',() => handlers.onAddFaction());

    const deleteButton = document.createElement('button');
    deleteButton.className = 'faction-editor-action';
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
    content.textContent = `${state.activeFactionEditorTab} 開發中`;
    editorBody.append(selectorRow,tabs,content);
}