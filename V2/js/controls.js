import { ALL_METRICS, SYSTEM_PROFILES } from './profiles.js';

// 根據目前狀態建立系統晶片與指標開關。
export function renderControls(state, handlers) {
  const chipsContainer = document.getElementById('systemChips');
  if (chipsContainer) {
    // 每次重繪前清除舊元素，確保選取狀態與資料同步。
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
    // 計算目前開啟的指標數量，用於維持至少三項指標。
    const activeCount = state.enabledMetrics.filter(Boolean).length;

    ALL_METRICS.forEach((metricName, idx) => {
      const isEnabled = state.enabledMetrics[idx];
      const btn = document.createElement('button');
      btn.className = `metric-toggle-btn ${isEnabled ? 'is-active' : 'is-disabled'}`;
      btn.textContent = metricName;

      btn.addEventListener('click', () => {
        // 已啟用且只剩三項時禁止關閉，以確保雷達圖仍具可讀性。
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
  // 文本節點前的空格會將圖表數值與系統描述自然分隔。
  banner.append(span, document.createTextNode(` ${profile.desc}`));
}