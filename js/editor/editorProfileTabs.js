import {getProfileKey,getProfileName}from '../data/profiles.js';

export function createProfileTabs(data,state,handlers){
    const profileTabs = document.createElement('div');
    profileTabs.className = 'score-editor-tabs';
    profileTabs.setAttribute('role', 'tablist');
    profileTabs.setAttribute('aria-label', '選擇要編輯的比較項目');
    state.activeProfiles.forEach((profile, index) => {
        const faction = data.factions.find((item) => item.definition.id === profile.factionId);
        if (!faction) return;
        const key = getProfileKey(profile.factionId, profile.branchId, profile.classId);
        const tab = document.createElement('button');
        tab.type = 'button';
        tab.className = 'score-editor-tab';
        tab.setAttribute('role', 'tab');
        tab.setAttribute('aria-selected', state.editingProfileKey === key ? 'true' : 'false');
        tab.textContent = getProfileName(
        faction,
        profile.branchId,
        profile.classId
        );
        tab.title = `${faction.definition.name} · ${getProfileName(faction, profile.branchId, profile.classId)}`;
        tab.addEventListener('click', () => handlers.onSelectEditorProfile(key));
        profileTabs.appendChild(tab);
    });
    return profileTabs;
}