import { getVariantName } from './profiles.js';

export function renderControls(data, state, handlers) {
  const factionContainer = document.getElementById('systemChips');
  if (factionContainer) {
    factionContainer.replaceChildren();
    data.factions.forEach((faction) => {
      const { id, name } = faction.definition;
      const isSelected = state.activeFactions.includes(id);
      const button = document.createElement('button');
      button.className = `lumi-chip ${isSelected ? 'is-active' : ''}`;
      button.setAttribute('aria-pressed', isSelected ? 'true' : 'false');
      button.textContent = name;
      button.addEventListener('click', () => handlers.onToggleFaction(id));
      factionContainer.appendChild(button);
    });
  }

  const profileContainer = document.getElementById('factionProfiles');
  if (profileContainer) {
    profileContainer.replaceChildren();
    state.activeFactions.forEach((factionId) => {
      const faction = data.factions.find((item) => item.definition.id === factionId);
      if (!faction) return;

      const label = document.createElement('label');
      label.className = 'profile-select';
      const title = document.createElement('span');
      title.textContent = faction.definition.name;
      const select = document.createElement('select');
      select.setAttribute('aria-label', `${faction.definition.name}評比階級或分支`);

      Object.keys(faction.scores.classes || {}).forEach((variantId) => {
        const option = document.createElement('option');
        option.value = variantId;
        option.textContent = getVariantName(faction, variantId);
        option.selected = state.activeClasses[factionId] === variantId;
        select.appendChild(option);
      });

      select.addEventListener('change', () => handlers.onSelectClass(factionId, select.value));
      label.append(title, select);
      profileContainer.appendChild(label);
    });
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
  const selectedMetric = data.metrics.find((metric) => metric.id === state.selectedMetricId);

  if (title) {
    title.textContent = selectedMetric
      ? `子指標：${selectedMetric.name}`
      : '主指標（點選圖表節點查看子指標）';
  }
  if (backButton) {
    backButton.hidden = !selectedMetric;
    backButton.onclick = selectedMetric ? onBack : null;
  }
}

export function renderTacticalBanner(info) {
  const banner = document.getElementById('tacticalBanner');
  if (!banner) return;

  banner.replaceChildren();
  if (!info) {
    banner.textContent = '戰術情報：懸停或使用鍵盤選取圖表節點以查看指標說明。';
    return;
  }

  const title = document.createElement('span');
  title.textContent = `[${info.factionName} · ${info.variantName} · ${info.metricName}: ${info.score ?? '—'}/10]`;
  banner.append(title, document.createTextNode(` ${info.description || '尚無指標說明。'}`));
}
