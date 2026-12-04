import { calculateMetricScore, getProfileKey, getProfileName } from './profiles.js';
import {getBaseMetricScore, getEditedMetricScore, formatScore} from './scoreHelpers.js'
import { createSliderRow } from './scoreSlider.js'
import { createProfileTabs } from './editorProfileTabs.js';

export function renderScoreEditor(data, state, handlers) {
  const panel = document.getElementById('editorPanel');
  const layout = document.getElementById('dashboardLayout');
  const toggle = document.getElementById('editorToggle');
  if (!panel || !layout || !toggle) return;

  panel.hidden = !state.editorOpen;
  layout.classList.toggle('is-editor-open', state.editorOpen);
  toggle.setAttribute('aria-expanded', state.editorOpen ? 'true' : 'false');
  toggle.classList.toggle('is-active', state.editorOpen);
  const editorBody = document.getElementById('editorContent');
  editorBody.replaceChildren();
  const editorTitle = document.getElementById('editorTitle');
  if (editorTitle) {
    editorTitle.textContent = '分數編輯器';
  }
  const editorTabs = document.getElementById('editorTabs');
  if (editorTabs) {
    editorTabs.replaceChildren(createProfileTabs(data,state,handlers));
  }
  // const header = document.createElement('div');
  // header.className = 'score-editor-header';
  // const title = document.createElement('h3');
  // title.className = 'score-editor-title';
  // title.textContent = '分數編輯器';
  // const closeButton = document.createElement('button');
  // closeButton.type = 'button';
  // closeButton.className = 'score-editor-close';
  // closeButton.textContent = '收起';
  // closeButton.setAttribute('aria-label', '收起分數編輯器');
  // closeButton.addEventListener('click', handlers.onToggleEditor);
  // header.append(title, closeButton);
  // editorBody.appendChild(header);
  // const profileTabs = createProfileTabs(data,state,handlers);
  // editorBody.appendChild(profileTabs);

  const activeProfile = state.activeProfiles.find((profile) =>
    getProfileKey(profile.factionId, profile.branchId, profile.classId) === state.editingProfileKey) ||
    state.activeProfiles[0];
  const faction = activeProfile && data.factions.find((item) =>
    item.definition.id === activeProfile.factionId);
  if (!activeProfile || !faction) {
    const empty = document.createElement('p');
    empty.className = 'score-editor-empty';
    empty.textContent = '請先新增一個比較項目，再編輯分數。';
    editorBody.appendChild(empty);
    return;
  }

  const profileKey = getProfileKey(activeProfile.factionId, activeProfile.branchId, activeProfile.classId);
  const profileHeader = document.createElement('div');
  profileHeader.className = 'score-editor-profile';
  const profileName = document.createElement('p');
  profileName.className = 'score-editor-profile-name';
  profileName.textContent = `${faction.definition.name} · ${getProfileName(faction, activeProfile.branchId, activeProfile.classId)}`;
  const resetButton = document.createElement('button');
  resetButton.type = 'button';
  resetButton.className = 'score-editor-reset';
  resetButton.textContent = '還原原始分數';
  resetButton.disabled = !state.scoreOverrides?.[profileKey];
  resetButton.addEventListener('click', () => handlers.onResetScores(profileKey));
  profileHeader.append(profileName, resetButton);
  editorBody.appendChild(profileHeader);

  const instructions = document.createElement('p');
  instructions.className = 'score-editor-help';
  instructions.textContent = '拖曳子指標滑桿，圖表會即時更新並自動儲存。';
  editorBody.appendChild(instructions);

  const sliderList = document.createElement('div');
  sliderList.className = 'score-editor-list';
  data.metrics.forEach((metric, index) => {
    const baseScore = getBaseMetricScore(faction, activeProfile, metric);
    const metricScore = getEditedMetricScore(state, activeProfile, metric, baseScore);
    const group = document.createElement('details');
    group.className = 'score-editor-group';
    group.open = true;

    const groupTitle = document.createElement('summary');
    groupTitle.className = 'score-editor-group-title';
    const metricName = document.createElement('span');
    metricName.textContent = metric.name;
    metricName.className = 'score-editor-metric-name';
    const groupColor = getComputedStyle(document.documentElement)
      .getPropertyValue(`--metric-group-${index + 1}`)
      .trim();
    metricName.style.color = groupColor;
    group.style.borderLeftColor = groupColor;
    const summaryScore = document.createElement('span');
    const score = metricScore && calculateMetricScore(data, metricScore, metric);
    summaryScore.className = 'score-editor-group-score';
    summaryScore.textContent = Number.isFinite(score) ? `${formatScore(score)} / ${data.systemConfig.limits.scoreMax}` : '未評分';
    groupTitle.append(metricName, summaryScore);
    group.appendChild(groupTitle);

    const rows = document.createElement('div');
    rows.className = 'score-editor-group-rows';
    metric.subMetrics.forEach((subMetric) => {
      const value = metricScore?.subMetrics?.[subMetric.id];
      rows.appendChild(createSliderRow(
        data,
        state,
        faction,
        metric,
        subMetric,
        value,
        data.systemConfig.limits,
        activeProfile,
        handlers
      ));
    });
    group.appendChild(rows);
    sliderList.appendChild(group);
  });
  editorBody.appendChild(sliderList);
}