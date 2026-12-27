import { calculateMetricScore, getProfileName } from '../data/profiles.js';
import { getEditedMetricScore } from '../editor/scoreHelpers.js';

let animFrameId = null;
let containerEl = null;
let canvasEl = null;
let currentData = null;
let currentState = null;
let autoRotate = false;
let showLabels = false;
let hoverPosition = null;

export function setRadar3DLabelsVisible(visible) {
  showLabels = Boolean(visible);
}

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
  const bg = getComputedStyle(document.documentElement).getPropertyValue('--surface-dim').trim();
  const rgb = parseCssColor(bg);
  if (!rgb) return true;
  const luminance = (0.2126 * rgb.r + 0.7152 * rgb.g + 0.0722 * rgb.b) / 255;
  return luminance < 0.5;
}

function toneColorForLabel(color, darkTheme = true) {
  const rgb = parseCssColor(color);
  if (!rgb) return color;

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
  const metricGroups = Array.from({ length: 6 }, (_, index) =>
    cs.getPropertyValue(`--metric-group-${index + 1}`).trim()
  ).filter(Boolean);

  return {
    text: cs.getPropertyValue('--on-surface').trim() || '#e2e8f0',
    muted: cs.getPropertyValue('--on-surface-variant').trim() || '#94a3b8',
    grid: cs.getPropertyValue('--stroke-default').trim() || 'rgba(148, 163, 184, 0.25)',
    background: cs.getPropertyValue('--surface-dim').trim() || '#f2f0f0',
    metricGroups: metricGroups.length ? metricGroups : ['#0369a1', '#b45309', '#047857', '#be123c', '#6d28d9', '#be185d'],
    series: series.length ? series : ['#2575fc', '#5b6e9e', '#228a49']
  };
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

function buildTowers(data, state, colors) {
  const profiles = state.activeProfiles || [];
  const metrics = getVisibleMetrics(data, state);
  const scoreMax = data.systemConfig?.limits?.scoreMax || 10;

  // Deduplicate towers by factionId + branchId, keeping the first slot's index for color parity with 2D.
  const towerSpecs = [];
  const seen = new Set();
  profiles.forEach((profile, slotIndex) => {
    const faction = data.factions.find((f) => f.definition.id === profile.factionId);
    if (!faction) return;
    const branchId =
      profile.branchId ||
      faction.definition.branches?.[0]?.id ||
      Object.keys(faction.scores?.branches || {})[0];
    const key = `${faction.definition.id}::${branchId || ''}`;
    if (seen.has(key)) return;
    seen.add(key);
    towerSpecs.push({ faction, branchId, slotIndex });
  });

  if (!towerSpecs.length && data.factions[0]) {
    const faction = data.factions[0];
    const branchId =
      faction.definition.branches?.[0]?.id ||
      Object.keys(faction.scores?.branches || {})[0];
    towerSpecs.push({ faction, branchId, slotIndex: 0 });
  }

  // Shared global height range across all active towers so tiers align when overlapped.
  const allHeights = towerSpecs.flatMap(({ faction }) =>
    (faction.definition.classes || []).map((cls) => {
      const h = Number(cls.height);
      return Number.isFinite(h) ? h : 0;
    })
  );
  const globalMinH = allHeights.length ? Math.min(...allHeights) : 0;
  const globalMaxH = allHeights.length ? Math.max(...allHeights) : 0;
  const globalCenterH = (globalMinH + globalMaxH) / 2;
  const globalSpanH = globalMaxH - globalMinH;
  const globalHeightScale = globalSpanH > 0 ? Math.min(0.65, 2.8 / globalSpanH) : 0.65;
  const globalMinY = (globalMinH - globalCenterH) * globalHeightScale;
  const globalMaxY = (globalMaxH - globalCenterH) * globalHeightScale;

  return towerSpecs.map(({ faction, branchId, slotIndex }, tIdx) => {
    const towerOffsetX = 0;
    const classes = faction.definition.classes || [];

    const rawLayers = classes
      .map((cls, idx) => {
        const rawHeight = Number(cls.height);
        const heightValue = Number.isFinite(rawHeight) ? rawHeight : 0;
        return { cls, idx, heightValue };
      })
      .sort((a, b) => a.heightValue - b.heightValue);

    const layers = rawLayers.map(({ cls, idx, heightValue }) => {
      const yCoord = (heightValue - globalCenterH) * globalHeightScale;
      const points3D = metrics.map((metric, mIdx) => {
        const score = getClassMetricScore(data, state, faction, branchId, cls.id, metric);
        const ratio = Math.max(0, score / scoreMax);
        const radius = ratio * 1.4;
        const angle = -Math.PI / 2 + (mIdx / Math.max(1, metrics.length)) * Math.PI * 2;
        return {
          x: towerOffsetX + Math.cos(angle) * radius,
          z: Math.sin(angle) * radius,
          y: yCoord,
          metric,
          score
        };
      });

      return {
        id: cls.id,
        name: cls.name || `Class ${idx + 1}`,
        heightCoord: heightValue,
        yCoord,
        points3D
      };
    });

    const branchName =
      faction.definition.branches?.find((b) => b.id === branchId)?.name || branchId || '';

    return {
      towerIndex: tIdx,
      towerCount: towerSpecs.length,
      towerOffsetX,
      towerColor: colors.series[slotIndex % colors.series.length],
      layers,
      minY: globalMinY,
      maxY: globalMaxY,
      label: `${faction.definition.name} · ${branchName}`
    };
  });
}

function drawFloorRadar(ctx, metrics, sourceMetrics, centerX, centerY, scale, floorY, colors, darkTheme, scoreMax) {
  if (!metrics.length) return;

  const maxRadius = 1.4;
  const ringCount = 5;
  const axisPoints = metrics.map((metric, index) => {
    const angle = -Math.PI / 2 + (index / metrics.length) * Math.PI * 2;
    return {
      metric,
      angle,
      x: Math.cos(angle),
      z: Math.sin(angle)
    };
  });

  ctx.save();
  ctx.lineWidth = 1;
  ctx.font = '11px sans-serif';
  ctx.textBaseline = 'middle';
  ctx.strokeStyle = colors.grid;
  ctx.fillStyle = colors.muted;

  // Concentric score rings laid on the ground plane make the tower shapes readable as radar values.
  for (let ring = 1; ring <= ringCount; ring += 1) {
    const radius = (ring / ringCount) * maxRadius;
    const ringPoints = axisPoints.map(({ x, z }) =>
      projectPoint(x * radius, floorY, z * radius, centerX, centerY, scale)
    );
    ctx.beginPath();
    ringPoints.forEach((point, index) => {
      if (index === 0) ctx.moveTo(point.sx, point.sy);
      else ctx.lineTo(point.sx, point.sy);
    });
    ctx.closePath();
    ctx.globalAlpha = ring === ringCount ? 0.62 : 0.34;
    ctx.stroke();

    const score = (scoreMax * ring) / ringCount;
    const scorePoint = projectPoint(-0.035, floorY, -radius, centerX, centerY, scale);
    ctx.globalAlpha = 0.9;
    ctx.textAlign = 'right';
    ctx.fillText(Number.isInteger(score) ? String(score) : score.toFixed(1), scorePoint.sx - 3, scorePoint.sy - 2);
  }

  axisPoints.forEach(({ metric, x, z }) => {
    const sourceMetricId = metric.parentMetricId || metric.id;
    const metricIndex = sourceMetrics.findIndex((sourceMetric) => sourceMetric.id === sourceMetricId);
    const metricColor = metricIndex >= 0
      ? colors.metricGroups[metricIndex % colors.metricGroups.length]
      : (darkTheme ? '#e2e8f0' : '#334155');
    const end = projectPoint(x * maxRadius, floorY, z * maxRadius, centerX, centerY, scale);
    const dist = 2;
    const labelPoint = projectPoint(x * dist, floorY, z * dist, centerX, centerY, scale);
    const origin = projectPoint(0, floorY, 0, centerX, centerY, scale);

    ctx.strokeStyle = metricColor;
    ctx.globalAlpha = 0.55;
    ctx.beginPath();
    ctx.moveTo(origin.sx, origin.sy);
    ctx.lineTo(end.sx, end.sy);
    ctx.stroke();

    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    ctx.fillStyle = metricColor;
    ctx.fillText(metric.name || '', labelPoint.sx, labelPoint.sy);
  });

  ctx.globalAlpha = 0.85;
  ctx.textAlign = 'left';
  ctx.fillStyle = darkTheme ? '#cbd5e1' : '#475569';
  const scaleLabelPoint = projectPoint(0.06, floorY, -maxRadius * 0.72, centerX, centerY, scale);
  //tx.fillText(`分數 / ${scoreMax}`, scaleLabelPoint.sx + 4, scaleLabelPoint.sy - 5);
  ctx.restore();
}

function drawHoveredNode(ctx, nodes, centerX, centerY, scale, floorY, colors, darkTheme, canvasWidth, canvasHeight) {
  if (!hoverPosition || !nodes.length) return;

  let closest = null;
  let closestDistance = 16;
  nodes.forEach((node) => {
    const dx = node.projected.sx - hoverPosition.x;
    const dy = node.projected.sy - hoverPosition.y;
    const distance = Math.hypot(dx, dy);
    if (distance < closestDistance) {
      closest = node;
      closestDistance = distance;
    }
  });
  if (!closest) return;

  const floorPoint = projectPoint(closest.point.x, floorY, closest.point.z, centerX, centerY, scale);
  const color = closest.towerColor;
  const pointRadius = 5;

  ctx.save();
  ctx.setLineDash([4, 4]);
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  ctx.globalAlpha = 0.9;
  ctx.beginPath();
  ctx.moveTo(closest.projected.sx, closest.projected.sy);
  ctx.lineTo(floorPoint.sx, floorPoint.sy);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.globalAlpha = 1;
  ctx.fillStyle = colors.background;
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(floorPoint.sx, floorPoint.sy, pointRadius + 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(closest.projected.sx, closest.projected.sy, pointRadius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = colors.background;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  const metricName = closest.point.metric.name || 'Metric';
  const formattedScore = Number.isFinite(closest.point.score)
    ? new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 }).format(closest.point.score)
    : '—';
  const scoreText = `${formattedScore} / ${closest.scoreMax}`;
  const contextText = `${closest.towerLabel} · ${closest.layerName}`;
  ctx.font = '12px sans-serif';
  ctx.textBaseline = 'alphabetic';
  const labelWidth = Math.max(ctx.measureText(metricName).width, ctx.measureText(contextText).width);
  const valueWidth = ctx.measureText(scoreText).width;
  const boxWidth = Math.max(labelWidth + valueWidth + 34, 190);
  const boxHeight = 54;
  let boxX = closest.projected.sx + 14;
  let boxY = closest.projected.sy - boxHeight - 12;
  if (boxX + boxWidth > canvasWidth - 8) boxX = closest.projected.sx - boxWidth - 14;
  if (boxY < 8) boxY = closest.projected.sy + 14;
  boxX = Math.max(8, Math.min(canvasWidth - boxWidth - 8, boxX));
  boxY = Math.max(8, Math.min(canvasHeight - boxHeight - 8, boxY));

  ctx.fillStyle = darkTheme ? 'rgba(15, 23, 42, 0.94)' : 'rgba(255, 255, 255, 0.96)';
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(boxX, boxY, boxWidth, boxHeight, 9);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = darkTheme ? '#f8fafc' : '#0f172a';
  ctx.font = '600 12px sans-serif';
  ctx.fillText(metricName, boxX + 10, boxY + 17);
  ctx.fillStyle = colors.muted;
  ctx.font = '10px sans-serif';
  ctx.fillText(contextText, boxX + 10, boxY + 37, boxWidth - 76);
  ctx.textAlign = 'right';
  ctx.fillStyle = color;
  ctx.font = '600 12px sans-serif';
  ctx.fillText(scoreText, boxX + boxWidth - 10, boxY + 17);
  ctx.restore();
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
  const colors = getThemeColors();
  ctx.save();
  ctx.scale(dpr, dpr);

  ctx.fillStyle = colors.background;
  ctx.fillRect(0, 0, w, h);

  const metrics = getVisibleMetrics(currentData, currentState);
  const towers = buildTowers(currentData, currentState, colors);
  const scoreMax = currentData.systemConfig?.limits?.scoreMax || 10;
  const floorY = towers.length ? Math.min(...towers.map((tower) => tower.minY)) - 0.3 : -0.3;

  // 1. Bounding box across all towers for auto-fit & centering
  const baseScale = Math.min(w, h) * 0.25;
  const rawPts = [];
  towers.forEach((tower) => {
    rawPts.push(
      projectPoint(tower.towerOffsetX, tower.minY - 0.3, 0, 0, 0, baseScale),
      projectPoint(tower.towerOffsetX, tower.maxY + 0.3, 0, 0, 0, baseScale)
    );
    tower.layers.forEach((layer) => {
      layer.points3D.forEach((pt) => {
        rawPts.push(projectPoint(pt.x, pt.y, pt.z, 0, 0, baseScale));
      });
    });
  });
  metrics.forEach((metric, index) => {
    const angle = -Math.PI / 2 + (index / Math.max(1, metrics.length)) * Math.PI * 2;
    rawPts.push(projectPoint(Math.cos(angle) * 1.72, floorY, Math.sin(angle) * 1.72, 0, 0, baseScale));
  });

  let minPx = Infinity, maxPx = -Infinity, minPy = Infinity, maxPy = -Infinity;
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
  const fitRatio = Math.min((w - paddingX * 2) / boxW, (h - paddingY * 2) / boxH, 1.6);
  const scale = baseScale * Math.max(0.25, fitRatio);
  const centerX = w / 2 - ((minPx + maxPx) / 2) * (scale / baseScale);
  const centerY = h / 2 - ((minPy + maxPy) / 2) * (scale / baseScale);
  const hoverNodes = [];

  // 2. Draw each tower on the shared center axis
  const darkTheme = isDarkTheme();
  drawFloorRadar(ctx, metrics, currentData.metrics, centerX, centerY, scale, floorY, colors, darkTheme, scoreMax);
  towers.forEach((tower) => {
    const { layers, towerColor, towerOffsetX, towerIndex, towerCount, minY, maxY } = tower;
    // Fan labels left/right horizontally so overlapping towers keep their labels separated.
    const labelFanStep = towerCount >= 3 ? 96 : 112;
    const labelOffsetX = (towerIndex - (towerCount - 1) / 2) * labelFanStep;

    const axisStart = projectPoint(towerOffsetX, minY - 0.3, 0, centerX, centerY, scale);
    const axisEnd = projectPoint(towerOffsetX, maxY + 0.3, 0, centerX, centerY, scale);
    ctx.strokeStyle = colors.grid;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(axisStart.sx, axisStart.sy);
    ctx.lineTo(axisEnd.sx, axisEnd.sy);
    ctx.stroke();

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
    layers.forEach((layer) => {
        if (!layer.points3D.length) return;
        const labelColor = toneColorForLabel(towerColor, darkTheme);
        const projected = layer.points3D.map((pt) =>
            projectPoint(pt.x, pt.y, pt.z, centerX, centerY, scale)
        );
        layer.points3D.forEach((point, pointIndex) => {
          hoverNodes.push({
            point,
            projected: projected[pointIndex],
            towerColor,
            towerLabel: tower.label,
            layerName: layer.name,
            scoreMax
          });
        });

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

        if (showLabels) {
            const layerCenter = projectPoint(towerOffsetX, layer.yCoord, 0, centerX, centerY, scale);
            const labelX = layerCenter.sx + labelOffsetX;
            const labelY = layerCenter.sy;
            const text = `${layer.name} (h:${layer.heightCoord})`;

            ctx.save();
            ctx.globalAlpha = 1;
            ctx.font = '12px sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';

            const padX = 6;
            const textW = ctx.measureText(text).width;
            const pillLeft = labelX - textW / 2 - padX;
            const pillRight = labelX + textW / 2 + padX;

            // Leader line connecting the fanned pill back to the tower's vertical axis.
            if (Math.abs(labelOffsetX) > 1) {
                const anchorX = labelOffsetX > 0 ? pillLeft : pillRight;
                ctx.save();
                ctx.strokeStyle = labelColor;
                ctx.globalAlpha = 0.5;
                ctx.lineWidth = 1;
                ctx.beginPath();
                ctx.moveTo(layerCenter.sx, layerCenter.sy);
                ctx.lineTo(anchorX, labelY);
                ctx.stroke();
                ctx.restore();
            }

            ctx.fillStyle = darkTheme ? 'rgba(15, 23, 42, 0.78)' : 'rgba(255, 255, 255, 0.86)';
            ctx.fillRect(pillLeft, labelY - 9, textW + padX * 2, 18);

            ctx.fillStyle = labelColor;
            ctx.fillText(text, labelX, labelY);
            ctx.restore();
        }
    });
  });

  drawHoveredNode(ctx, hoverNodes, centerX, centerY, scale, floorY, colors, darkTheme, w, h);

  const summaryLines = [
    '3D 模式',
    ...towers.map((t, i) => `塔 ${i + 1}: ${t.label}`),
    `塔數: ${towers.length} · 指標: ${metrics.length}`
  ];

  ctx.save();
  ctx.font = '13px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';

  const lineHeight = 18;
  const padX = 8;
  const padY = 5;
  const maxTextW = Math.max(...summaryLines.map((line) => ctx.measureText(line).width), 0);
  const blockH = summaryLines.length * lineHeight + padY * 2;
  const blockTop = h - 10 - blockH;

  ctx.fillStyle = darkTheme ? 'rgba(15, 23, 42, 0.72)' : 'rgba(255, 255, 255, 0.82)';
  ctx.fillRect(14 - padX, blockTop, maxTextW + padX * 2, blockH);

  ctx.fillStyle = darkTheme ? '#ffffff' : '#0f172a';
  summaryLines.forEach((line, idx) => {
    const baselineY = blockTop + padY + (idx + 0.8) * lineHeight;
    ctx.fillText(line, 14, baselineY);
  });
  ctx.restore();

  // Restore the per-frame DPR transform; otherwise it compounds every animation frame.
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
    hoverPosition = null;
    viewAngle.dragging = true;
    viewAngle.lastX = e.clientX;
    viewAngle.lastY = e.clientY;
    canvasEl.style.cursor = 'grabbing';
  });
  canvasEl.addEventListener('pointermove', (event) => {
    if (viewAngle.dragging) return;
    const rect = canvasEl.getBoundingClientRect();
    hoverPosition = { x: event.clientX - rect.left, y: event.clientY - rect.top };
  });
  canvasEl.addEventListener('pointerleave', () => {
    hoverPosition = null;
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
  viewAngle.yaw -= dx * 0.008;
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
  hoverPosition = null;
  canvasEl = null;
  containerEl = null;
}