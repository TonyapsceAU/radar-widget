import { ALL_METRICS, SYSTEM_PROFILES } from './profiles.js';

export function renderControls(state, handlers) {
  const chipsContainer = document.getElementById('systemChips');
  if (chipsContainer) {
    chipsContainer.replaceChildren();
    Object.keys(SYSTEM_PROFILES).forEach((sysName) => {
      const isSelected = state.activeSystems.includes(sysName);
      const btn = document.createElement('button');
      btn.className = `lumi-chip ${isSelected ? 'is-active' : ''}`;
      btn.setAttribute('aria-pressed', isSelected ? 'true' : 'false');
      btn.textContent = sysName;

      btn.addEventListener('click', () => handlers.onToggleSystem(sysName));
      chipsContainer.appendChild(btn);
    });
  }

  const metricContainer = document.getElementById('metricToggles');
  if (metricContainer) {
    metricContainer.replaceChildren();
    const activeCount = state.enabledMetrics.filter(Boolean).length;

    ALL_METRICS.forEach((metricName, idx) => {
      const isEnabled = state.enabledMetrics[idx];
      const btn = document.createElement('button');
      btn.className = `metric-toggle-btn ${isEnabled ? 'is-active' : 'is-disabled'}`;
      btn.textContent = metricName;

      btn.addEventListener('click', () => {
        if (isEnabled && activeCount <= 3) return;
        handlers.onToggleMetric(idx);
      });

      metricContainer.appendChild(btn);
    });
  }
}

export function renderTacticalBanner({ sysName, metricName, score }) {
  const banner = document.getElementById('tacticalBanner');
  const profile = SYSTEM_PROFILES[sysName];
  if (!banner || !profile) return;

  banner.replaceChildren();
  const span = document.createElement('span');
  span.textContent = `[${sysName} - ${metricName}: ${score}/10]`;
  banner.append(span, document.createTextNode(` ${profile.desc}`));
}