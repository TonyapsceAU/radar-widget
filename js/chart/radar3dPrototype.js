import { calculateMetricScore, getProfileName } from '../data/profiles.js';
import { getEditedMetricScore } from '../editor/scoreHelpers.js';

let animFrameId = null;
let containerEl = null;
let canvasEl = null;
let currentData = null;
let currentState = null;

// 簡單的軌道角度狀態，方便先看立體層次與連線
const viewAngle = {
  yaw: 0.65,
  pitch: 0.42,
  dragging: false,
  lastX: 0,
  lastY: 0
};

function getThemeColors() {
  const cs = getComputedStyle(document.documentElement);
  return {
    text: cs.getPropertyValue('--on-surface').trim() || '#e2e8f0',
    muted: cs.getPropertyValue('--on-surface-variant').trim() || '#94a3b8',
    grid: cs.getPropertyValue('--stroke-default').trim() || 'rgba(148, 163, 184, 0.25)',
    accent: cs.getPropertyValue('--chart-1').trim() || '#38bdf8',
    secondary: cs.getPropertyValue('--chart-2').trim() || '#818cf8'
  };
}

function getVisibleMetrics(data, state) {
  const selectedMetric = data.metrics.find((m) => m.id === state.selectedMetricId);
  if (state.showAllSubMetrics) {
    return data.metrics
      .filter((m) => state.enabledMetrics.includes(m.id))
      .flatMap((m) => m.subMetrics || []);
  }
  return selectedMetric
    ? (selectedMetric.subMetrics || [])
    : data.metrics.filter((m) => state.enabledMetrics.includes(m.id));
}

function getClassMetricScore(data, state, faction, branchId, classId, metric) {
  const profile = { factionId: faction.definition.id, branchId, classId };
  const baseScore = faction.scores?.branches?.[branchId]?.classes?.[classId]?.metrics?.[metric.id];
  const edited = getEditedMetricScore(state, profile, metric, baseScore);
  if (!edited) return 0;
  const val = calculateMetricScore(data, edited, metric);
  return Number.isFinite(val) ? val : 0;
}

function projectPoint(x, y, z, width, height, scale) {
  // 繞 Y 軸旋轉（yaw）
  const cosY = Math.cos(viewAngle.yaw);
  const sinY = Math.sin(viewAngle.yaw);
  const x1 = x * cosY - z * sinY;
  const z1 = x * sinY + z * cosY;

  // 繞 X 軸俯仰（pitch）
  const cosP = Math.cos(viewAngle.pitch);
  const sinP = Math.sin(viewAngle.pitch);
  const y2 = y * cosP - z1 * sinP;
  const z2 = y * sinP + z1 * cosP;

  // 簡易透視投影
  const fov = 520;
  const factor = fov / Math.max(120, fov + z2);
  return {
    sx: width / 2 + x1 * scale * factor,
    sy: height / 2 - y2 * scale * factor
  };
}

function buildLayers(data, state) {
  const activeProfile = state.activeProfiles?.[0];
  const faction =
    data.factions.find((f) => f.definition.id === activeProfile?.factionId) || data.factions[0];
  if (!faction) return { layers: [], metrics: [], label: '' };

  const branchId =
    activeProfile?.branchId ||
    faction.definition.branches?.[0]?.id ||
    Object.keys(faction.scores?.branches || {})[0];

  const metrics = getVisibleMetrics(data, state);
  const classes = faction.definition.classes || [];
  const scoreMax = data.systemConfig?.limits?.scoreMax || 10;

  const layers = classes.map((cls, idx) => {
    const rawHeight = Number(cls.height);
    const heightCoord = Number.isFinite(rawHeight) ? rawHeight : 0;
    const points3D = metrics.map((metric, mIdx) => {
      const score = getClassMetricScore(data, state, faction, branchId, cls.id, metric);
      const ratio = Math.max(0, score / scoreMax);
      const radius = ratio * 1.4;
      const angle = -Math.PI / 2 + (mIdx / Math.max(1, metrics.length)) * Math.PI * 2;
      return {
        x: Math.cos(angle) * radius,
        z: Math.sin(angle) * radius,
        y: heightCoord
      };
    });

    return {
      id: cls.id,
      name: getProfileName(faction, branchId, cls.id) || cls.name || `Class ${idx + 1}`,
      heightCoord,
      points3D
    };
  });

  return {
    layers,
    metrics,
    label: `${faction.definition.name} · ${branchId || ''}`
  };
}

function drawFrame() {
  if (!canvasEl || !currentData || !currentState) return;
  const rect = canvasEl.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  const w = Math.max(1, Math.floor(rect.width));
  const h = Math.max(1, Math.floor(rect.height));

  if (canvasEl.width !== w * dpr || canvasEl.height !== h * dpr) {
    canvasEl.width = w * dpr;
    canvasEl.height = h * dpr;
  }

  const ctx = canvasEl.getContext('2d');
  ctx.save();
  ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, w, h);

  const colors = getThemeColors();
  const { layers, metrics, label } = buildLayers(currentData, currentState);
  const scale = Math.min(w, h) * 0.22;

  // 中心垂直高度軸
  const heights = layers.map((l) => l.heightCoord);
  const minH = Math.min(0, ...heights);
  const maxH = Math.max(1, ...heights);
  const axisStart = projectPoint(0, minH - 0.5, 0, w, h, scale);
  const axisEnd = projectPoint(0, maxH + 0.5, 0, w, h, scale);
  ctx.strokeStyle = colors.grid;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(axisStart.sx, axisStart.sy);
  ctx.lineTo(axisEnd.sx, axisEnd.sy);
  ctx.stroke();

  // 連接相鄰階位層的側邊連線，形成 3D 量體骨架
  for (let i = 0; i < layers.length - 1; i++) {
    const a = layers[i];
    const b = layers[i + 1];
    const count = Math.min(a.points3D.length, b.points3D.length);
    for (let v = 0; v < count; v++) {
      const p1 = projectPoint(a.points3D[v].x, a.points3D[v].y, a.points3D[v].z, w, h, scale);
      const p2 = projectPoint(b.points3D[v].x, b.points3D[v].y, b.points3D[v].z, w, h, scale);
      ctx.strokeStyle = colors.secondary;
      ctx.globalAlpha = 0.45;
      ctx.beginPath();
      ctx.moveTo(p1.sx, p1.sy);
      ctx.lineTo(p2.sx, p2.sy);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;

  // 繪製各階位雷達多邊形
  layers.forEach((layer, idx) => {
    if (!layer.points3D.length) return;
    const projected = layer.points3D.map((pt) => projectPoint(pt.x, pt.y, pt.z, w, h, scale));

    ctx.beginPath();
    projected.forEach((pt, idxPt) => {
      if (idxPt === 0) ctx.moveTo(pt.sx, pt.sy);
      else ctx.lineTo(pt.sx, pt.sy);
    });
    ctx.closePath();

    ctx.fillStyle = idx % 2 === 0 ? colors.accent : colors.secondary;
    ctx.globalAlpha = 0.16;
    ctx.fill();

    ctx.globalAlpha = 0.9;
    ctx.strokeStyle = idx % 2 === 0 ? colors.accent : colors.secondary;
    ctx.lineWidth = 2;
    ctx.stroke();

    // 標示階位名稱與 height 座標
    ctx.globalAlpha = 1;
    ctx.fillStyle = colors.text;
    ctx.font = '12px sans-serif';
    ctx.fillText(`${layer.name} (h:${layer.heightCoord})`, projected[0].sx + 8, projected[0].sy);
  });

  // 左上角顯示目前 3D 原型資訊與指標數
  ctx.fillStyle = colors.muted;
  ctx.font = '12px sans-serif';
  ctx.fillText(`3D Prototype · ${label} · 指標數: ${metrics.length}（拖曳可轉向）`, 12, 20);

  ctx.restore();
  animFrameId = requestAnimationFrame(drawFrame);
}

export function mountRadar3D(targetContainer, data, state) {
  unmountRadar3D();
  containerEl = targetContainer;
  currentData = data;
  currentState = state;
  if (!containerEl) return;

  containerEl.innerHTML = '';
  canvasEl = document.createElement('canvas');
  canvasEl.style.width = '100%';
  canvasEl.style.height = '100%';
  canvasEl.style.display = 'block';
  canvasEl.style.cursor = 'grab';
  containerEl.appendChild(canvasEl);

  canvasEl.addEventListener('pointerdown', (e) => {
    viewAngle.dragging = true;
    viewAngle.lastX = e.clientX;
    viewAngle.lastY = e.clientY;
    canvasEl.style.cursor = 'grabbing';
  });
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);

  animFrameId = requestAnimationFrame(drawFrame);
}

function onPointerMove(e) {
  if (!viewAngle.dragging) return;
  const dx = e.clientX - viewAngle.lastX;
  const dy = e.clientY - viewAngle.lastY;
  viewAngle.lastX = e.clientX;
  viewAngle.lastY = e.clientY;
  viewAngle.yaw += dx * 0.008;
  viewAngle.pitch = Math.max(-1.2, Math.min(1.2, viewAngle.pitch + dy * 0.008));
}

function onPointerUp() {
  if (!viewAngle.dragging) return;
  viewAngle.dragging = false;
  if (canvasEl) canvasEl.style.cursor = 'grab';
}

export function updateRadar3D(data, state) {
  currentData = data;
  currentState = state;
}

export function unmountRadar3D() {
  if (animFrameId) {
    cancelAnimationFrame(animFrameId);
    animFrameId = null;
  }
  window.removeEventListener('pointermove', onPointerMove);
  window.removeEventListener('pointerup', onPointerUp);
  if (containerEl) {
    containerEl.innerHTML = '';
  }
  canvasEl = null;
  containerEl = null;
}
