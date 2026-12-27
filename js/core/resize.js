const STORAGE_KEY = 'radar_widget_canvas_size_v1';
const MIN_WIDTH = 260;
const MIN_HEIGHT = 260;

function loadSize() {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch (error) {
    console.warn('Unable to restore chart canvas size.', error);
    return {};
  }
}

function saveSize(size) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(size));
  } catch (error) {
    console.warn('Unable to save chart canvas size.', error);
  }
}

function maxCanvasWidth() {
  const dashboard = document.getElementById('dashboardLayout');
  const editorOpen = !document.getElementById('editorPanel')?.hidden;
  const mobileLayout = window.matchMedia('(max-width: 600px)').matches;
  const editorSpace = editorOpen && !mobileLayout ? 240 + 16 : 0;
  return Math.max(MIN_WIDTH, (dashboard?.clientWidth || window.innerWidth) - editorSpace);
}

function applyCanvasSize(size) {
  const chart = document.getElementById('chart-zone');
  const dashboard = document.getElementById('dashboardLayout');
  const chartColumn = chart?.closest('.chart-column');
  if (!chart || !dashboard || !chartColumn) return;

  if (Number.isFinite(size.height)) {
    chart.style.height = `${size.height}px`;
    dashboard.style.setProperty('--chart-canvas-height', `${size.height}px`);
  }

  if (Number.isFinite(size.width)) {
    size.width = Math.min(size.width, maxCanvasWidth());
    const editorOpen = !document.getElementById('editorPanel')?.hidden;
    const mobileLayout = window.matchMedia('(max-width: 600px)').matches;
    if (editorOpen && !mobileLayout) {
      chartColumn.style.width = '';
      dashboard.style.gridTemplateColumns = `${size.width}px minmax(240px, 1fr)`;
    } else {
      dashboard.style.gridTemplateColumns = '';
      chartColumn.style.width = `${size.width}px`;
      chartColumn.style.maxWidth = '100%';
    }
  } else {
    chartColumn.style.width = '';
    dashboard.style.gridTemplateColumns = '';
  }
}

function attachResizeHandle(chart) {
  if (chart.dataset.resizeReady === 'true') return;
  const size = loadSize();
  const handle = document.createElement('button');
  handle.type = 'button';
  handle.className = 'resize-handle';
  handle.setAttribute('aria-label', 'Resize chart canvas');
  handle.title = 'Drag to resize chart';
  chart.appendChild(handle);
  chart.dataset.resizeReady = 'true';
  applyCanvasSize(size);

  handle.addEventListener('keydown', (event) => {
    const directions = { ArrowRight: 'width', ArrowLeft: 'width', ArrowDown: 'height', ArrowUp: 'height' };
    const dimension = directions[event.key];
    if (!dimension) return;
    event.preventDefault();
    const step = (event.shiftKey ? 40 : 10) * (event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1 : 1);
    const bounds = chart.getBoundingClientRect();
    if (dimension === 'width') size.width = Math.round(Math.max(MIN_WIDTH, Math.min(maxCanvasWidth(), bounds.width + step)));
    else size.height = Math.round(Math.max(MIN_HEIGHT, Math.min(window.innerHeight - 32, bounds.height + step)));
    applyCanvasSize(size);
    saveSize(size);
  });

  handle.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    handle.setPointerCapture(event.pointerId);
    const bounds = chart.getBoundingClientRect();
    const start = { x: event.clientX, y: event.clientY, width: bounds.width, height: bounds.height };
    const onMove = (moveEvent) => {
      size.width = Math.round(Math.max(MIN_WIDTH, Math.min(maxCanvasWidth(), start.width + moveEvent.clientX - start.x)));
      size.height = Math.round(Math.max(MIN_HEIGHT, Math.min(window.innerHeight - 32, start.height + moveEvent.clientY - start.y)));
      applyCanvasSize(size);
    };
    const onEnd = () => {
      handle.removeEventListener('pointermove', onMove);
      handle.removeEventListener('pointerup', onEnd);
      handle.removeEventListener('pointercancel', onEnd);
      saveSize(size);
    };
    handle.addEventListener('pointermove', onMove);
    handle.addEventListener('pointerup', onEnd);
    handle.addEventListener('pointercancel', onEnd);
  });

  window.addEventListener('resize', () => applyCanvasSize(size));
  const editor = document.getElementById('editorPanel');
  if (editor) {
    new MutationObserver(() => applyCanvasSize(size)).observe(editor, {
      attributes: true,
      attributeFilter: ['hidden']
    });
  }
}

export function initializeResizeHandles() {
  const chart = document.getElementById('chart-zone');
  if (chart) attachResizeHandle(chart);
}
