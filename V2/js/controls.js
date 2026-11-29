import { getSelectableProfiles } from './profiles.js';

export function renderControls(data, state, handlers) {
  const profileContainer = document.getElementById('profileOptions');
  if (profileContainer) {
    profileContainer.replaceChildren();
    getSelectableProfiles(data).forEach((profile) => {
      const isSelected = state.activeProfiles.some((active) =>
        active.factionId === profile.factionId && active.variantId === profile.variantId);
      const button = document.createElement('button');
      button.className = `lumi-chip ${isSelected ? 'is-active' : ''}`;
      button.setAttribute('aria-pressed', isSelected ? 'true' : 'false');
      button.textContent = profile.label;
      button.addEventListener('click', () => handlers.onToggleProfile(profile));
      profileContainer.appendChild(button);
    });
  }

  const compareTitle = document.getElementById('profileOptionsTitle');
  if (compareTitle) {
    compareTitle.textContent = `選擇比較體系／分支（最多 ${data.systemConfig.limits.maxSelectedFactions} 項）`;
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
