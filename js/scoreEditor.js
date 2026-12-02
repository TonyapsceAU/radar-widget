import { calculateMetricScore, getProfileKey, getProfileName } from './profiles.js';

function getBaseMetricScore(faction, profile, metric) {
  return faction.scores.branches[profile.branchId]?.classes?.[profile.classId]?.metrics?.[metric.id] || null;
}

export function getEditedMetricScore(state, profile, metric, baseScore) {
  const override = state.scoreOverrides?.[getProfileKey(profile.factionId, profile.branchId, profile.classId)]?.[metric.id];
  if (!override) return baseScore;
  return {
    ...(baseScore || {}),
    ...(Number.isFinite(override.value) ? { value: override.value } : {}),
    subMetrics: {
      ...((baseScore && baseScore.subMetrics) || {}),
      ...(override.subMetrics || {})
    }
  };
}

function formatScore(value) {
  return Number.isInteger(value) ? String(value) : String(Number(value.toFixed(2)));
}

function createSliderRow(data, state, faction, metric, subMetric, value, limits, profile, handlers) {
  const row = document.createElement('label');
  row.className = 'score-slider-row';

  const meta = document.createElement('span');
  meta.className = 'score-slider-meta';
  const name = document.createElement('span');
  name.className = 'score-slider-name';
  name.textContent = subMetric.name;
  const badge = document.createElement('output');
  badge.className = 'score-slider-value';
  badge.textContent = Number.isFinite(value) ? formatScore(value) : '—';
  meta.append(name, badge);

  const slider = document.createElement('input');
  slider.type = 'range';
  slider.min = String(limits.scoreMin);
  slider.max = String(limits.scoreMax);
  slider.step = String(limits.scoreStep);
  slider.value = String(Number.isFinite(value) ? value : limits.scoreMin);
  slider.setAttribute('aria-label', `${metric.name} · ${subMetric.name}`);
  slider.addEventListener('input', () => {
    const nextValue = Number(slider.value);
    badge.textContent = formatScore(nextValue);
    handlers.onChangeScore(profile, metric.id, subMetric.id, nextValue);
    const updatedScore = getEditedMetricScore(
      state,
      profile,
      metric,
      getBaseMetricScore(faction, profile, metric)
    );
    const resetButton =document.querySelector('.score-editor-reset');
    if (resetButton) {
      resetButton.disabled = false;
    }
    const updatedValue = updatedScore && calculateMetricScore(data, updatedScore, metric);
    const scoreOutput = row.closest('.score-editor-group')?.querySelector('.score-editor-group-score');
    if (scoreOutput) {
      scoreOutput.textContent = Number.isFinite(updatedValue)
        ? `${formatScore(updatedValue)} / ${data.systemConfig.limits.scoreMax}`
        : '未評分';
    }
  });

  row.append(meta, slider);
  return row;
}

export function renderScoreEditor(data, state, handlers) {
  const panel = document.getElementById('scoreEditor');
  const layout = document.getElementById('chartEditorLayout');
  const toggle = document.getElementById('scoreEditorToggle');
  if (!panel || !layout || !toggle) return;

  panel.hidden = !state.scoreEditorOpen;
  layout.classList.toggle('is-editor-open', state.scoreEditorOpen);
  toggle.setAttribute('aria-expanded', state.scoreEditorOpen ? 'true' : 'false');
  toggle.classList.toggle('is-active', state.scoreEditorOpen);
  if (!state.scoreEditorOpen) {
    panel.replaceChildren();
    return;
  }

  panel.replaceChildren();
  const header = document.createElement('div');
  header.className = 'score-editor-header';
  const title = document.createElement('h3');
  title.className = 'score-editor-title';
  title.textContent = '分數編輯器';
  const closeButton = document.createElement('button');
  closeButton.type = 'button';
  closeButton.className = 'score-editor-close';
  closeButton.textContent = '收起';
  closeButton.setAttribute('aria-label', '收起分數編輯器');
  closeButton.addEventListener('click', handlers.onToggleScoreEditor);
  header.append(title, closeButton);
  panel.appendChild(header);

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
  panel.appendChild(profileTabs);

  const activeProfile = state.activeProfiles.find((profile) =>
    getProfileKey(profile.factionId, profile.branchId, profile.classId) === state.editingProfileKey) ||
    state.activeProfiles[0];
  const faction = activeProfile && data.factions.find((item) =>
    item.definition.id === activeProfile.factionId);
  if (!activeProfile || !faction) {
    const empty = document.createElement('p');
    empty.className = 'score-editor-empty';
    empty.textContent = '請先新增一個比較項目，再編輯分數。';
    panel.appendChild(empty);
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
  panel.appendChild(profileHeader);

  const instructions = document.createElement('p');
  instructions.className = 'score-editor-help';
  instructions.textContent = '拖曳子指標滑桿，圖表會即時更新並自動儲存。';
  panel.appendChild(instructions);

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
  panel.appendChild(sliderList);
}