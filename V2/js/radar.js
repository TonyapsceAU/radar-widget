
    // System Data & Presets
    const ALL_METRICS = ["破壞威能", "環境適性", "精神干涉", "續航與修復", "覆蓋範圍", "戰術機變", "穩定代價比"];

    const SYSTEM_PROFILES = {
      "女性高階魔法": {
        scores: [9, 5, 7, 4, 8, 7, 4],
        colorIndex: 0,
        desc: "擁有極高毀滅威力與廣域覆蓋，但施展代價高昂且續航能力有限。"
      },
      "男性魔導器具": {
        scores: [8, 6, 1, 5, 6, 5, 9],
        colorIndex: 1,
        desc: "高度穩定且高性價比，缺乏精神干涉手段，火力表現扎實。"
      },
      "鍊金與官僚後勤": {
        scores: [4, 7, 3, 6, 4, 8, 10],
        colorIndex: 2,
        desc: "戰術穩定度極致，極高的資源轉換與後勤效益，單體爆發較弱。"
      },
      "血族 (吸血鬼)": {
        scores: [6, 7, 8, 9, 5, 9, 6],
        colorIndex: 3,
        desc: "兼具卓越的肉體修復與精神控制，機變性強，善於持久單挑。"
      },
      "深淵海族": {
        scores: [7, 10, 4, 9, 9, 8, 3],
        colorIndex: 4,
        desc: "具備極致的環境適應力與廣域控制能力，遠離水域後代價劇增。"
      },
      "狼人勢力": {
        scores: [6, 8, 10, 7, 7, 7, 5],
        colorIndex: 5,
        desc: "精神壓迫感極強，近戰適應度與野性機敏度高，綜合表現均衡。"
      },
      "神話異種 (如溫迪哥)": {
        scores: [10, 9, 8, 8, 9, 4, 2],
        colorIndex: 6,
        desc: "天災級強大破壞力與適應力，但戰術缺乏靈活性且極度不穩定。"
      }
    };

    // State Management
    const state = {
      activeSystems: ["女性高階魔法", "血族 (吸血鬼)"],
      enabledMetrics: [true, true, true, true, true, true, true]
    };

    let radarChart = null;

    function getLumiChartTokens() {
      const cs = getComputedStyle(document.documentElement);
      return {
        fontFamily: cs.getPropertyValue('--ff-sans').trim() || "'Google Sans Flex', sans-serif",
        monoFamily: cs.getPropertyValue('--ff-mono').trim() || "'Google Sans Code', monospace",
        textColor: cs.getPropertyValue('--on-surface').trim() || '#000000',
        deEmphasisColor: cs.getPropertyValue('--on-surface-variant').trim() || 'rgba(0,0,0,0.62)',
        gridColor: cs.getPropertyValue('--stroke-default').trim() || 'rgba(0,0,0,0.08)',
        surfaceColor: cs.getPropertyValue('--surface-bright').trim() || '#ffffff',
        series: [
          cs.getPropertyValue('--chart-1').trim() || '#2575fc',
          cs.getPropertyValue('--chart-2').trim() || '#5b6e9e',
          cs.getPropertyValue('--chart-3').trim() || '#228a49',
          cs.getPropertyValue('--chart-4').trim() || '#62991b',
          cs.getPropertyValue('--chart-5').trim() || '#1e564d',
          cs.getPropertyValue('--chart-6').trim() || '#526a45',
          cs.getPropertyValue('--chart-7').trim() || '#2780c4',
          cs.getPropertyValue('--chart-8').trim() || '#997112',
          cs.getPropertyValue('--chart-9').trim() || '#705ec2',
          cs.getPropertyValue('--chart-10').trim() || '#c84288'
        ],
        alpha: function(c, a) {
          if (typeof c !== 'string') return 'transparent';
          c = c.trim();
          if (c.charAt(0) === '#') {
            var h = c.slice(1);
            if (h.length === 3) h = h[0]+h[0]+h[1]+h[1]+h[2]+h[2];
            return 'rgba(' + parseInt(h.slice(0,2),16) + ',' + parseInt(h.slice(2,4),16) + ',' + parseInt(h.slice(4,6),16) + ',' + a + ')';
          }
          if (c.slice(0,3) === 'rgb') {
            var p = c.slice(c.indexOf('(')+1, c.indexOf(')')).split(',');
            return 'rgba(' + (p[0]||'0').trim() + ',' + (p[1]||'0').trim() + ',' + (p[2]||'0').trim() + ',' + a + ')';
          }
          return c;
        }
      };
    }

    function enableChartKeyboardA11y(chart) {
      const cv = chart && chart.canvas;
      if (!cv || cv.dataset.lumiChartKeyBound) return;
      cv.dataset.lumiChartKeyBound = '1';
      cv.setAttribute('tabindex', '0');
      cv.setAttribute('role', 'application');
      cv.setAttribute('aria-roledescription', 'interactive chart');
      
      let live = document.getElementById('lumi-chart-live');
      if (!live) {
        live = document.createElement('div');
        live.id = 'lumi-chart-live';
        live.setAttribute('role', 'status');
        live.setAttribute('aria-live', 'polite');
        live.setAttribute('aria-atomic', 'true');
        live.style.cssText = 'position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0;';
        document.body.appendChild(live);
      }

      let idx = -1;
      cv.addEventListener('keydown', (e) => {
        if (e.defaultPrevented) return;
        if (!['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp', 'Home', 'End', 'Escape'].includes(e.key)) return;
        
        if (e.key === 'Escape') {
          idx = -1;
          chart.setActiveElements([]);
          if (chart.tooltip) chart.tooltip.setActiveElements([], { x: 0, y: 0 });
          chart.update('none');
          return;
        }

        const dsList = chart.data.datasets || [];
        const visDs = dsList.map((_, d) => d).filter(d => chart.isDatasetVisible(d) && (dsList[d].data || []).length);
        if (!visDs.length) return;

        const steps = [];
        const len = Math.max(...visDs.map(d => dsList[d].data.length));
        for (let i = 0; i < len; i++) {
          steps.push(visDs.filter(d => dsList[d].data[i] != null).map(d => ({ datasetIndex: d, index: i })));
        }

        if (!steps.length) return;
        e.preventDefault();

        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') idx = (idx + 1) % steps.length;
        else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') idx = idx <= 0 ? steps.length - 1 : idx - 1;
        else if (e.key === 'Home') idx = 0;
        else if (e.key === 'End') idx = steps.length - 1;

        const active = steps[idx];
        const meta = chart.getDatasetMeta(active[0].datasetIndex);
        const el = meta && meta.data && meta.data[active[0].index];
        const pos = el && el.tooltipPosition ? el.tooltipPosition() : { x: 0, y: 0 };
        
        chart.setActiveElements(active);
        if (chart.tooltip) chart.tooltip.setActiveElements(active, pos);
        chart.update('none');

        const tt = chart.tooltip;
        const msg = (tt && tt.body && tt.body.length)
          ? ((tt.title || []).join(' ') ? (tt.title.join(' ') + ': ') : '') + tt.body.map(b => (b.lines || []).join(' ')).join('; ')
          : active.map(a => `${dsList[a.datasetIndex].label || 'Value'}: ${JSON.stringify(dsList[a.datasetIndex].data[a.index])}`).join(', ');
        live.replaceChildren(document.createTextNode(`${msg} (${idx + 1} of ${steps.length})`));
      });
    }

    function whenReady(globalName, init, zoneId, tries = 100) {
      if (typeof window[globalName] !== 'undefined') {
        Promise.resolve().then(init).catch(err => showErrorFallback(zoneId, err));
        return;
      }
      if (tries <= 0) {
        showErrorFallback(zoneId, new Error(globalName + ' failed to load'));
        return;
      }
      setTimeout(() => whenReady(globalName, init, zoneId, tries - 1), 30);
    }

    function showErrorFallback(containerId, error) {
      console.error(`Render error in ${containerId}:`, error);
      const container = document.getElementById(containerId);
      if (container) {
        const card = document.createElement('div');
        card.className = 'error-fallback-card';
        card.style.cssText = 'padding: var(--lumi-sys-spacing--l, 16px); background: var(--surface-dim, #f2f0f0); border-radius: 16px; text-align: center; color: var(--on-surface-variant, rgba(0,0,0,0.62));';
        const title = document.createElement('p');
        title.className = 'lumi-body-m';
        title.style.margin = '0';
        if (title) title.textContent = '無法載入圖表';
        const sub = document.createElement('p');
        sub.className = 'lumi-body-s';
        sub.style.margin = '4px 0 0 0';
        if (sub) sub.textContent = '渲染雷達圖組件時發生錯誤。';
        card.append(title, sub);
        container.replaceChildren(card);
      }
    }

    // Build Data Configuration
    function prepareChartData() {
      const tokens = getLumiChartTokens();
      
      const filteredLabels = ALL_METRICS.filter((_, idx) => state.enabledMetrics[idx]);
      
      const datasets = state.activeSystems.map((sysName) => {
        const sys = SYSTEM_PROFILES[sysName];
        const color = tokens.series[sys.colorIndex % tokens.series.length];
        const filteredScores = sys.scores.filter((_, idx) => state.enabledMetrics[idx]);

        return {
          label: sysName,
          data: filteredScores,
          borderColor: color,
          backgroundColor: tokens.alpha(color, 0.2),
          borderWidth: 2,
          pointBackgroundColor: tokens.surfaceColor,
          pointBorderColor: color,
          pointBorderWidth: 2,
          pointRadius: 4,
          pointHoverRadius: 6,
          pointHoverBorderWidth: 2
        };
      });

      return { labels: filteredLabels, datasets };
    }

    function renderLegend() {
      const legendContainer = document.getElementById('radarLegend');
      const tokens = getLumiChartTokens();
      legendContainer.replaceChildren();

      state.activeSystems.forEach((sysName) => {
        const sys = SYSTEM_PROFILES[sysName];
        const color = tokens.series[sys.colorIndex % tokens.series.length];

        const item = document.createElement('div');
        item.className = 'lumi-legend-item';

        const dot = document.createElement('span');
        dot.className = 'lumi-legend-dot';
        dot.style.backgroundColor = color;

        const label = document.createElement('span');
        label.className = 'lumi-legend-label';
        if (label) label.textContent = sysName;

        item.appendChild(dot);
        item.appendChild(label);
        legendContainer.appendChild(item);
      });
    }

    function initCharts() {
      const tokens = getLumiChartTokens();
      Chart.defaults.font.family = tokens.fontFamily;
      Chart.defaults.color = tokens.deEmphasisColor;
      Chart.defaults.animation.duration = 200;

      const ctx = document.getElementById('radarCanvas').getContext('2d');
      const data = prepareChartData();

      radarChart = new Chart(ctx, {
        type: 'radar',
        data: data,
        options: {
          responsive: true,
          maintainAspectRatio: false,
          layout: {
            padding: { top: 16, right: 16, bottom: 16, left: 16 }
          },
          plugins: {
            legend: { display: false },
            tooltip: {
              backgroundColor: tokens.surfaceColor,
              titleColor: tokens.textColor,
              bodyColor: tokens.deEmphasisColor,
              borderColor: tokens.gridColor,
              borderWidth: 1,
              cornerRadius: 8,
              padding: 10,
              callbacks: {
                label: function(context) {
                  return ` ${context.dataset.label}: ${context.raw} / 10`;
                }
              }
            }
          },
          scales: {
            r: {
              min: 0,
              max: 10,
              beginAtZero: true,
              ticks: {
                stepSize: 2,
                display: false
              },
              grid: {
                color: tokens.gridColor
              },
              angleLines: {
                color: tokens.gridColor
              },
              pointLabels: {
                font: {
                  family: tokens.fontFamily,
                  size: 12,
                  weight: '400'
                },
                color: tokens.textColor
              }
            }
          },
          onHover: (event, activeElements) => {
            const banner = document.getElementById('tacticalBanner');
            if (activeElements && activeElements.length > 0) {
              const el = activeElements[0];
              const sysName = radarChart.data.datasets[el.datasetIndex].label;
              const metricName = radarChart.data.labels[el.index];
              const score = radarChart.data.datasets[el.datasetIndex].data[el.index];
              const profile = SYSTEM_PROFILES[sysName];

              banner.replaceChildren();
              const span = document.createElement('span');
              if (span) span.textContent = `[${sysName} - ${metricName}: ${score}/10]`;
              banner.appendChild(span);
              banner.appendChild(document.createTextNode(` ${profile.desc}`));
            }
          }
        }
      });

      enableChartKeyboardA11y(radarChart);
      renderLegend();
      renderControls();
    }

    function updateViz() {
      if (!radarChart) return;
      const data = prepareChartData();
      radarChart.data.labels = data.labels;
      radarChart.data.datasets = data.datasets;
      radarChart.update();
      renderLegend();
      renderControls();
      saveUserState();
    }

    function renderControls() {
      // System selection chips
      const chipsContainer = document.getElementById('systemChips');
      chipsContainer.replaceChildren();

      Object.keys(SYSTEM_PROFILES).forEach(sysName => {
        const isSelected = state.activeSystems.includes(sysName);
        const btn = document.createElement('button');
        btn.className = `lumi-chip ${isSelected ? 'is-active' : ''}`;
        btn.setAttribute('aria-pressed', isSelected ? 'true' : 'false');
        if (btn) btn.textContent = sysName;

        btn.addEventListener('click', () => {
          if (isSelected) {
            if (state.activeSystems.length > 1) {
              state.activeSystems = state.activeSystems.filter(s => s !== sysName);
            }
          } else {
            if (state.activeSystems.length < 3) {
              state.activeSystems.push(sysName);
            } else {
              // Replace second element to stay max 3
              state.activeSystems.shift();
              state.activeSystems.push(sysName);
            }
          }
          updateViz();
        });

        chipsContainer.appendChild(btn);
      });

      // Metric Toggles
      const metricContainer = document.getElementById('metricToggles');
      metricContainer.replaceChildren();

      ALL_METRICS.forEach((metricName, idx) => {
        const isEnabled = state.enabledMetrics[idx];
        const activeCount = state.enabledMetrics.filter(Boolean).length;
        
        const btn = document.createElement('button');
        btn.className = `metric-toggle-btn ${isEnabled ? 'is-active' : 'is-disabled'}`;
        if (btn) btn.textContent = metricName;

        btn.addEventListener('click', () => {
          if (isEnabled && activeCount <= 3) {
            return; // Keep at least 3 metrics for valid radar shape
          }
          state.enabledMetrics[idx] = !state.enabledMetrics[idx];
          updateViz();
        });

        metricContainer.appendChild(btn);
      });
    }

    // State Persistence Implementation
    function applySavedState(raw) {
      if (typeof raw === 'string') { try { raw = JSON.parse(raw); } catch (_) { return false; } }
      if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return false;
      
      if (Array.isArray(raw.activeSystems) && raw.activeSystems.length > 0) {
        state.activeSystems = raw.activeSystems.filter(sys => SYSTEM_PROFILES[sys]);
      }
      if (Array.isArray(raw.enabledMetrics) && raw.enabledMetrics.length === ALL_METRICS.length) {
        state.enabledMetrics = raw.enabledMetrics.map(Boolean);
      }
      updateViz();
      return true;
    }

    function saveUserState() {
      if (window.pageVault?.save) {
        window.pageVault.save('viz.state', { ...state }).catch(() => {});
      }
    }

    (async function hydrateState() {
      if (!window.pageVault) return;
      window.pageVault.onRestore?.(async () => {
        const next = await window.pageVault.load('viz.state');
        if (next !== undefined) applySavedState(next);
      });
      try {
        await window.pageVault.ready;
        const saved = await window.pageVault.load('viz.state');
        if (saved !== undefined) applySavedState(saved);
      } catch (_) {}
    })();

    // Initialize Readiness Gate
    whenReady('Chart', () => document.fonts.ready.then(initCharts), 'chart-zone');

    // Theme & Dynamic Resize Handling
    const applyTheme = t => {
      document.documentElement.setAttribute('data-theme', t);
      if (radarChart) updateViz();
    };
    if (!document.documentElement.hasAttribute('data-theme') && window.matchMedia?.('(prefers-color-scheme: dark)').matches) {
      applyTheme('dark');
    }
    window.addEventListener('message', e => {
      if (e.data?.type === 'set-theme' || e.data?.type === 'APPLY_THEME') applyTheme(e.data.theme);
    });

    (function autoResize() {
      function notifyHeight() {
        const root = document.querySelector('.widget-container') || document.body;
        const h = Math.ceil(Math.max(root.getBoundingClientRect().bottom, root.scrollHeight));
        window.parent.postMessage({ type: 'widget-resize', height: h }, '*');
      }
      window.addEventListener('load', () => setTimeout(notifyHeight, 120));
      new ResizeObserver(notifyHeight).observe(document.documentElement);
    })();
  