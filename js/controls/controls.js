import { getSelectableProfiles } from '../data/profiles.js';

function createSelectField(labelText, options, selectedId, onChange) {
  const field = document.createElement('div');
  field.className = 'profile-field';

  const label = document.createElement('label');
  label.textContent = labelText;

  const select = document.createElement('select');
  select.dataset.field = labelText === '階位' ? 'class' : labelText;
  select.value = selectedId;
  options.forEach((optionData) => {
    const option = document.createElement('option');
    option.value = optionData.id;
    option.textContent = optionData.name;
    option.disabled = optionData.disabled === true;
    select.appendChild(option);
  });
  select.value = selectedId;
  select.addEventListener('change', () => onChange(select.value));
  label.appendChild(select);
  field.appendChild(label);
  return field;
}

function createDescription(labelText, description) {
  const paragraph = document.createElement('p');
  paragraph.className = 'profile-description';
  const label = document.createElement('strong');
  label.textContent = `${labelText}：`;
  paragraph.append(label, document.createTextNode(description || '尚無說明。'));
  return paragraph;
}

function hasProfileScores(faction, branchId, classId) {
  const metrics = faction.scores.branches[branchId]?.classes?.[classId]?.metrics || {};
  return Object.values(metrics).some((score) =>
    Number.isFinite(score.value) ||
    Object.values(score.subMetrics || {}).some((value) => Number.isFinite(value)));
}

function getAvailableClass(faction, branchId, state, slotIndex, preferredClassId) {
  const classes = [...faction.definition.classes].reverse();
  const preferredClass = classes.find((item) => item.id === preferredClassId);
  const candidates = preferredClass
    ? [preferredClass, ...classes.filter((item) => item.id !== preferredClassId)]
    : classes;
  const isAvailable = (classDefinition) => !state.activeProfiles.some((profile, index) =>
    index !== slotIndex &&
    profile.factionId === faction.definition.id &&
    profile.branchId === branchId &&
    profile.classId === classDefinition.id);
  return candidates.find((item) => isAvailable(item) && hasProfileScores(faction, branchId, item.id)) ||
    candidates.find(isAvailable) ||
    candidates[0];
}

function getDefaultProfile(faction, state, slotIndex) {
  const candidates = faction.definition.branches.flatMap((branch) =>
    [...faction.definition.classes].reverse().map((classDefinition) => ({
      branchId: branch.id,
      classId: classDefinition.id
    }))
  );
  const isAvailable = (candidate) => !state.activeProfiles.some((profile, index) =>
    index !== slotIndex &&
    profile.factionId === faction.definition.id &&
    profile.branchId === candidate.branchId &&
    profile.classId === candidate.classId);
  return candidates.find((candidate) =>
    isAvailable(candidate) && hasProfileScores(faction, candidate.branchId, candidate.classId)) ||
    candidates.find(isAvailable) ||
    candidates[0];
}

// 依資料清單與目前狀態重建比較選項及指標篩選按鈕。
export function renderControls(data, state, handlers) {
  const profileContainer = document.getElementById('profileOptions');
  if (profileContainer) {
    profileContainer.replaceChildren();
    const factionOptions = data.factions.map((faction) => ({
      id: faction.definition.id,
      name: faction.definition.name
    }));
    const maxProfiles = data.systemConfig.limits.maxSelectedProfiles;
    const colors = getComputedStyle(document.documentElement);

    state.activeProfiles.forEach((profile, index) => {
      const faction = data.factions.find((item) => item.definition.id === profile.factionId);
      if (!faction) return;
      const { definition } = faction;
      const branch = definition.branches.find((item) => item.id === profile.branchId);
      const classDefinition = definition.classes.find((item) => item.id === profile.classId);
      if (!branch || !classDefinition) return;

      const card = document.createElement('article');
      card.className = 'profile-slot-card';
      card.style.setProperty(
        '--slot-color',
        colors.getPropertyValue(`--chart-${(definition.colorIndex || 0) + 1}`).trim() || 'var(--primary)'
      );

      const header = document.createElement('div');
      header.className = 'profile-slot-header';
      const title = document.createElement('h3');
      title.className = 'profile-slot-title';
      title.textContent = `比較 ${String.fromCharCode(65 + index)}`;
      const removeButton = document.createElement('button');
      removeButton.className = 'profile-remove-button';
      removeButton.type = 'button';
      removeButton.textContent = '移除';
      removeButton.setAttribute('aria-label', `移除比較 ${String.fromCharCode(65 + index)}`);
      removeButton.addEventListener('click', () => handlers.onRemoveProfile(index));
      header.append(title, removeButton);

      const branchOptions = definition.branches.map(({ id, name }) => ({ id, name }));
      const classOptions = definition.classes.map(({ id, name, height }) => ({
        id,
        name: `${name}${Number.isFinite(height) ? `（高度 ${height}）` : ''}`,
        disabled: state.activeProfiles.some((active, activeIndex) =>
          activeIndex !== index &&
          active.factionId === profile.factionId &&
          active.branchId === profile.branchId &&
          active.classId === id)
      }));

      card.append(
        header,
        createSelectField('體系', factionOptions, profile.factionId, (factionId) => {
          const nextFaction = data.factions.find((item) => item.definition.id === factionId);
          if (!nextFaction) return;
          const defaultProfile = getDefaultProfile(nextFaction, state, index);
          handlers.onChangeProfile(index, {
            factionId,
            branchId: defaultProfile.branchId,
            classId: defaultProfile.classId
          });
        }),
        createSelectField('分支', branchOptions, profile.branchId, (branchId) => {
          const classDefinition = getAvailableClass(faction, branchId, state, index, profile.classId);
          handlers.onChangeProfile(index, { ...profile, branchId, classId: classDefinition.id });
        }),
        createSelectField('階位', classOptions, profile.classId, (classId) => {
          handlers.onChangeProfile(index, { ...profile, classId });
        })
      );
      const classSelect = card.querySelector('select[data-field="class"]');
      if (classSelect) {
        classSelect.disabled = Boolean(state.is3dMode);
      }

      const meta = document.createElement('div');
      meta.className = 'profile-meta';
      const badge = document.createElement('span');
      badge.className = 'profile-rank-badge';
      badge.textContent = `高度 ${classDefinition.height ?? '—'}`;
      meta.append(badge, createDescription('分支', branch.desc), createDescription('階位', classDefinition.desc));
      if (!hasProfileScores(faction, profile.branchId, profile.classId)) {
        const scoreNote = document.createElement('p');
        scoreNote.className = 'profile-score-note';
        scoreNote.textContent = '此階位目前尚無已評分指標，雷達圖不會顯示數值。';
        meta.appendChild(scoreNote);
      }
      card.appendChild(meta);
      profileContainer.appendChild(card);
    });

    for (let index = state.activeProfiles.length; index < maxProfiles; index += 1) {
      const card = document.createElement('div');
      card.className = 'profile-slot-card profile-slot-empty';
      const title = document.createElement('h3');
      title.className = 'profile-slot-title';
      title.textContent = `比較 ${String.fromCharCode(65 + index)}`;
      const addButton = document.createElement('button');
      addButton.className = 'profile-add-button';
      addButton.type = 'button';
      addButton.textContent = '＋ 新增比較項';
      addButton.addEventListener('click', () => {
        const selectedKeys = new Set(state.activeProfiles.map((profile) =>
          `${profile.factionId}:${profile.branchId}:${profile.classId}`));
        const selectableProfiles = getSelectableProfiles(data).filter((profile) => !selectedKeys.has(profile.key));
        const nextProfile = selectableProfiles.find((profile) => {
          const faction = data.factions.find((item) => item.definition.id === profile.factionId);
          return faction && hasProfileScores(faction, profile.branchId, profile.classId);
        }) || selectableProfiles[0];
        if (nextProfile) handlers.onAddProfile(nextProfile);
      });
      card.append(title, addButton);
      profileContainer.appendChild(card);
    }

    const count = document.getElementById('profileCount');
    if (count) count.textContent = `${state.activeProfiles.length} / ${maxProfiles}`;
  }

  const metricContainer = document.getElementById('metricToggles');
  if (metricContainer) {
    metricContainer.replaceChildren();
    const minActive = data.systemConfig.limits.minActiveMetrics;

    data.metrics.forEach((metric) => {
      const isEnabled = state.enabledMetrics.includes(metric.id);
      const button = document.createElement('button');
      button.className = `metric-toggle-btn ${isEnabled ? 'is-active' : 'is-disabled'}`;
      button.setAttribute('aria-pressed', isEnabled ? 'true' : 'false');
      button.textContent = metric.name;
      button.addEventListener('click', () => {
        // 避免關閉指標後，雷達圖少於形成多邊形所需的軸數。
        if (isEnabled && state.enabledMetrics.length <= minActive) return;
        handlers.onToggleMetric(metric.id);
      });
      metricContainer.appendChild(button);
    });
  }
}

export function renderChartNavigation(data, state, onBack) {
  const title = document.getElementById('chartViewTitle');
  const backButton = document.getElementById('chartBack');
  const expandButton = document.getElementById('chartExpand');
  const metricGroupLegend = document.getElementById('metricGroupLegend');
  const selectedMetric = data.metrics.find((metric) => metric.id === state.selectedMetricId);

  // 有選取主指標時顯示子指標頁名與返回按鈕，否則維持總覽提示。
  if (title) {
    const enabledMetrics = data.metrics.filter((metric) => state.enabledMetrics.includes(metric.id));
    const subMetricCount = enabledMetrics.reduce((count, metric) => count + metric.subMetrics.length, 0);
    title.textContent = state.showAllSubMetrics
      ? `已啟用主指標的子指標（${subMetricCount} 項）`
      : selectedMetric
        ? `子指標：${selectedMetric.name}`
        : '主指標（點選圖表節點查看子指標）';
  }
  if (backButton) {
    backButton.hidden = !selectedMetric;
    backButton.onclick = selectedMetric ? onBack : null;
  }
  if (expandButton) {
    expandButton.textContent = state.showAllSubMetrics ? '返回主指標' : '展開全部子指標';
    expandButton.setAttribute('aria-pressed', state.showAllSubMetrics ? 'true' : 'false');
  }
  if (metricGroupLegend) {
    metricGroupLegend.replaceChildren();
    metricGroupLegend.hidden = !state.showAllSubMetrics;
    if (state.showAllSubMetrics) {
      const styles = getComputedStyle(document.documentElement);
      data.metrics.forEach((metric, index) => {
        if (!state.enabledMetrics.includes(metric.id)) return;
        const item = document.createElement('span');
        item.className = 'metric-group-legend-item';
        const swatch = document.createElement('span');
        swatch.className = 'metric-group-legend-swatch';
        swatch.style.backgroundColor = styles.getPropertyValue(`--metric-group-${index + 1}`).trim();
        const label = document.createElement('span');
        label.textContent = metric.name;
        item.append(swatch, label);
        metricGroupLegend.appendChild(item);
      });
    }
  }
  const chartZone = document.getElementById('chart-zone');
  if (chartZone) chartZone.classList.toggle('is-expanded', state.showAllSubMetrics);
  const dashboardLayout = document.getElementById('dashboardLayout');
  if (dashboardLayout) dashboardLayout.classList.toggle('is-expanded', state.showAllSubMetrics);
}

export function renderTacticalBanner(info) {
  const banner = document.getElementById('tacticalBanner');
  if (!banner) return;

  banner.replaceChildren();
  if (!info) {
    banner.textContent = '詳情：懸停或使用鍵盤選取圖表節點以查看指標說明。';
    return;
  }

  // 使用文字節點呈現資料，避免描述文字被當成 HTML 插入。
  const title = document.createElement('span');
  title.textContent = `[${info.factionName} · ${info.variantName} · ${info.metricName}: ${info.score ?? '—'}/10]`;
  banner.append(title, document.createTextNode(` ${info.description || '尚無指標說明。'}`));
}
