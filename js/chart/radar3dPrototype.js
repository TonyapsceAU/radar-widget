import { calculateMetricScore, getProfileName } from '../data/profiles.js';
import { getEditedMetricScore } from '../editor/scoreHelpers.js';

let animFrameId = null;
let containerEl = null;
let canvasEl = null;
let currentData = null;
let currentState = null;
let autoRotate = true;

function parseCssColor(color) {
  if (typeof color !== 'string') return null;
  const trimmed = color.trim();

  if (trimmed.startsWith('#')) {
    let hex = trimmed.slice(1);
    if (hex.length === 3) {
      hex = hex.split('').map((ch) => ch + ch).join('');
    }
    if (hex.length !== 6) return null;
    return {
      r: parseInt(hex.slice(0, 2), 16),
      g: parseInt(hex.slice(2, 4), 16),
      b: parseInt(hex.slice(4, 6), 16)
    };
  }

  const rgbMatch = trimmed.match(/^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)/i);
  if (rgbMatch) {
    return {
      r: Number(rgbMatch[1]),
      g: Number(rgbMatch[2]),
      b: Number(rgbMatch[3])
    };
  }

  return null;
}

function isDarkTheme() {
  const bg = getComputedStyle(document.documentElement).getPropertyValue('--surface').trim();
  const rgb = parseCssColor(bg);
  if (!rgb) return true;
  const luminance = (0.2126 * rgb.r + 0.7152 * rgb.g + 0.0722 * rgb.b) / 255;
  return luminance < 0.5;
}

function toneColorForLabel(color, darkTheme = true) {
  const rgb = parseCssColor(color);
  if (!rgb) return color;

  // Mix slightly toward light on dark surfaces, or slightly toward dark on light surfaces.
  const target = darkTheme ? 235 : 28;
  const mix = darkTheme ? 0.32 : 0.38;
  const r = Math.round(rgb.r + (target - rgb.r) * mix);
  const g = Math.round(rgb.g + (target - rgb.g) * mix);
  const b = Math.round(rgb.b + (target - rgb.b) * mix);
  return `rgb(${r}, ${g}, ${b})`;
}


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
  const series = Array.from({ length: 10 }, (_, index) =>
    cs.getPropertyValue(`--chart-${index + 1}`).trim()
  ).filter(Boolean);

  return {
    text: cs.getPropertyValue('--on-surface').trim() || '#e2e8f0',
    muted: cs.getPropertyValue('--on-surface-variant').trim() || '#94a3b8',
    grid: cs.getPropertyValue('--stroke-default').trim() || 'rgba(148, 163, 184, 0.25)',
    series: series.length ? series : ['#2575fc', '#5b6e9e', '#228a49']
  };
}

function getTowerSeriesColor(data, state, faction, branchId, colors) {
  const profiles = state.activeProfiles || [];
  const factionId = faction.definition.id;

  let slotIndex = profiles.findIndex(
    (p) => p.factionId === factionId && p.branchId === branchId
  );
  if (slotIndex === -1) {
    slotIndex = profiles.findIndex((p) => p.factionId === factionId);
  }
  if (slotIndex === -1) {
    const defIndex = (data.factions || []).findIndex((f) => f.definition.id === factionId);
    slotIndex = defIndex >= 0 ? defIndex : 0;
  }

  return colors.series[slotIndex % colors.series.length];
}


function getVisibleMetrics(data, state) {
    const selectedMetric = data.metrics.find((m) => m.id === state.selectedMetricId);
    if (state.showAllSubMetrics) {
        return data.metrics
            .filter((m) => state.enabledMetrics.includes(m.id))
            .flatMap((m) =>
                (m.subMetrics || []).map((sub) => ({
                    ...sub,
                    parentMetricId: m.id
                }))
            );
    }
    return selectedMetric
        ? (selectedMetric.subMetrics || [])
        : data.metrics.filter((m) => state.enabledMetrics.includes(m.id));
}


function getClassMetricScore(data, state, faction, branchId, classId, metric) {
    const profile = { factionId: faction.definition.id, branchId, classId };
    const parentMetric = data.metrics.find(
        (m) => m.id === (state.selectedMetricId || metric.parentMetricId)
    );
    const targetMetric = parentMetric || metric;
    const subMetric = parentMetric ? metric : null;

    const baseScore =
    faction.scores?.branches?.[branchId]?.classes?.[classId]?.metrics?.[targetMetric.id];
    const edited = getEditedMetricScore(state, profile, targetMetric, baseScore);
    if (!edited) return 0;
    if (subMetric) {
        const val = edited.subMetrics?.[subMetric.id];
        return Number.isFinite(val) ? val : 0;
    }
    const val = calculateMetricScore(data, edited, targetMetric);
    return Number.isFinite(val) ? val : 0;
}

function projectPoint(x, y, z, centerX, centerY, scale) {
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
        sx: centerX + x1 * scale * factor,
        sy: centerY - y2 * scale * factor
    };
}

function buildLayers(data, state) {
    const activeProfile = state.activeProfiles?.[0];
    const faction = data.factions.find((f) => 
        f.definition.id === activeProfile?.factionId) || data.factions[0];
    if (!faction) return { layers: [], metrics: [], label: '' };

    const branchId =
    activeProfile?.branchId ||
    faction.definition.branches?.[0]?.id ||
    Object.keys(faction.scores?.branches || {})[0];

    const metrics = getVisibleMetrics(data, state);
    const classes = faction.definition.classes || [];
    const scoreMax = data.systemConfig?.limits?.scoreMax || 10;

    // 1. 先取出每個階位的 raw height（無效值視為 0）並依高度由低到高排序
    const rawLayers = classes
        .map((cls, idx) => {
            const rawHeight = Number(cls.height);
            const heightValue = Number.isFinite(rawHeight) ? rawHeight : 0;
            return { cls, idx, heightValue };
        })
        .sort((a, b) => a.heightValue - b.heightValue);

    // 2. 計算高度範圍與中心點，讓整根 3D 柱體垂直置中於畫面
    const heights = rawLayers.map((item) => item.heightValue);
    const minH = heights.length ? Math.min(...heights) : 0;
    const maxH = heights.length ? Math.max(...heights) : 0;
    const centerH = (minH + maxH) / 2;
    const spanH = maxH - minH;
    // 若高度差很大，適度壓縮 Y 軸比例避免衝出畫面；距離仍嚴格成正比於 height 差值
    const heightScale = spanH > 0 ? Math.min(0.65, 2.8 / spanH) : 0.65;

    const layers = rawLayers.map(({ cls, idx, heightValue }) => {
        const yCoord = (heightValue - centerH) * heightScale;
        const points3D = metrics.map((metric, mIdx) => {
        const score = getClassMetricScore(data, state, faction, branchId, cls.id, metric);
        const ratio = Math.max(0, score / scoreMax);
        const radius = ratio * 1.4;
        const angle = -Math.PI / 2 + (mIdx / Math.max(1, metrics.length)) * Math.PI * 2;
        return {
            x: Math.cos(angle) * radius,
            z: Math.sin(angle) * radius,
            y: yCoord
        };
        });
        // console.log({"profilename":(faction, branchId, cls.id) , "name":cls.name , "class":`Class ${idx + 1}`});
        return {
            id: cls.id,
            name: cls.name || `Class ${idx + 1}`,
            heightCoord: heightValue,
            yCoord,
            points3D
        };
    });

    return {
        layers,
        metrics,
        minY: (minH - centerH) * heightScale,
        maxY: (maxH - centerH) * heightScale,
        label: `${faction.definition.name} · ${branchId || ''}`
    };
}

function drawFrame() {
    if (!canvasEl || !currentData || !currentState) return;

    if (!viewAngle.dragging && autoRotate) {
        viewAngle.yaw += 0.008;
    }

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

    ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
    ctx.fillRect(0, 0, w, h);

    const colors = getThemeColors();
    const {
        layers,
        metrics,
        minY,
        maxY,
        label,
        towerColor = colors.series?.[0] || '#38bdf8'
    } = buildLayers(currentData, currentState, colors);

    // 1. 先用基準比例投影所有點，找出畫面上的實際邊界
    const baseScale = Math.min(w, h) * 0.25;
    const rawPts = [
        projectPoint(0, minY - 0.3, 0, 0, 0, baseScale),
        projectPoint(0, maxY + 0.3, 0, 0, 0, baseScale)
    ];
    layers.forEach((layer) => {
        layer.points3D.forEach((pt) => {
            rawPts.push(projectPoint(pt.x, pt.y, pt.z, 0, 0, baseScale));
        });
    });

    let minPx = Infinity;
    let maxPx = -Infinity;
    let minPy = Infinity;
    let maxPy = -Infinity;
    rawPts.forEach((p) => {
        if (p.sx < minPx) minPx = p.sx;
        if (p.sx > maxPx) maxPx = p.sx;
        if (p.sy < minPy) minPy = p.sy;
        if (p.sy > maxPy) maxPy = p.sy;
    });

    const boxW = Math.max(40, maxPx - minPx);
    const boxH = Math.max(40, maxPy - minPy);
    const paddingX = 90;
    const paddingY = 64;
    const fitRatio = Math.min(
        (w - paddingX * 2) / boxW,
        (h - paddingY * 2) / boxH,
        1.6
    );
    const scale = baseScale * Math.max(0.25, fitRatio);

    const boxCenterX = (minPx + maxPx) / 2 * (scale / baseScale);
    const boxCenterY = (minPy + maxPy) / 2 * (scale / baseScale);
    const centerX = w / 2 - boxCenterX;
    const centerY = h / 2 - boxCenterY;

    // 2. 中心垂直高度軸
    const axisStart = projectPoint(0, minY - 0.3, 0, centerX, centerY, scale);
    const axisEnd = projectPoint(0, maxY + 0.3, 0, centerX, centerY, scale);
    ctx.strokeStyle = colors.grid;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(axisStart.sx, axisStart.sy);
    ctx.lineTo(axisEnd.sx, axisEnd.sy);
    ctx.stroke();

    // 3. 連接相鄰階位層的側邊連線
    for (let i = 0; i < layers.length - 1; i++) {
        const a = layers[i];
        const b = layers[i + 1];
        const count = Math.min(a.points3D.length, b.points3D.length);
        for (let v = 0; v < count; v++) {
            const p1 = projectPoint(a.points3D[v].x, a.points3D[v].y, a.points3D[v].z, centerX, centerY, scale);
            const p2 = projectPoint(b.points3D[v].x, b.points3D[v].y, b.points3D[v].z, centerX, centerY, scale);
            ctx.strokeStyle = towerColor;
            ctx.globalAlpha = 0.55;
            ctx.beginPath();
            ctx.moveTo(p1.sx, p1.sy);
            ctx.lineTo(p2.sx, p2.sy);
            ctx.stroke();
        }
    }
    ctx.globalAlpha = 1;

    // 4. 繪製各階位雷達多邊形
    const darkTheme = isDarkTheme();
    layers.forEach((layer) => {
        if (!layer.points3D.length) return;
        const labelColor = toneColorForLabel(towerColor, darkTheme);
        const projected = layer.points3D.map((pt) =>
            projectPoint(pt.x, pt.y, pt.z, centerX, centerY, scale)
        );

        ctx.beginPath();
        projected.forEach((pt, idxPt) => {
            if (idxPt === 0) ctx.moveTo(pt.sx, pt.sy);
            else ctx.lineTo(pt.sx, pt.sy);
        });
        ctx.closePath();

        ctx.fillStyle = towerColor;
        ctx.globalAlpha = 0.18;
        ctx.fill();

        ctx.globalAlpha = 0.95;
        ctx.strokeStyle = towerColor;
        ctx.lineWidth = 2;
        ctx.stroke();

        const layerCenter = projectPoint(0, layer.yCoord, 0, centerX, centerY, scale);
        const text = `${layer.name} (h:${layer.heightCoord})`;

        ctx.save();
        ctx.globalAlpha = 1;
        ctx.font = '12px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        const padX = 6;
        const textW = ctx.measureText(text).width;
        ctx.fillStyle = darkTheme ? 'rgba(15, 23, 42, 0.72)' : 'rgba(255, 255, 255, 0.82)';
        ctx.fillRect(layerCenter.sx - textW / 2 - padX, layerCenter.sy - 9, textW + padX * 2, 18);

        ctx.fillStyle = labelColor;
        ctx.fillText(text, layerCenter.sx, layerCenter.sy);
        ctx.restore();
    });

    // 左上角除錯資訊：確認層數、指標數與目前 yaw 角度
    ctx.fillStyle = '#ffffff';
    ctx.font = '13px sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(`3D · ${label} · 層數:${layers.length} · 指標:${metrics.length}`, 14, 24);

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
