import {getBaseMetricScore,getEditedMetricScore,formatScore} from './scoreHelpers.js';
import {calculateMetricScore} from '../data/profiles.js';

export function createSliderRow(data, state, faction, metric, subMetric, value, limits, profile, handlers) {
  const row = document.createElement('label');
  row.className = 'score-slider-row';

  const meta = document.createElement('span');
  meta.className = 'score-slider-meta';
  const name = document.createElement('span');
  name.className = 'score-slider-name';
  name.textContent = subMetric.name;
  const badge = document.createElement('output');
  badge.className = 'score-slider-value';
  badge.textContent = Number.isFinite(value) ? formatScore(value) : '—';
  meta.append(name, badge);

  const slider = document.createElement('input');
  slider.type = 'range';
  slider.min = String(limits.scoreMin);
  slider.max = String(limits.scoreMax);
  slider.step = String(limits.scoreStep);
  slider.value = String(Number.isFinite(value) ? value : limits.scoreMin);
  slider.setAttribute('aria-label', `${metric.name} · ${subMetric.name}`);
  slider.addEventListener('input', () => {
    const nextValue = Number(slider.value);
    badge.textContent = formatScore(nextValue);
    handlers.onChangeScore(profile, metric.id, subMetric.id, nextValue);
    const updatedScore = getEditedMetricScore(
      state,
      profile,
      metric,
      getBaseMetricScore(faction, profile, metric)
    );
    const resetButton =document.querySelector('.score-editor-reset');
    if (resetButton) {
      resetButton.disabled = false;
    }
    const updatedValue = updatedScore && calculateMetricScore(data, updatedScore, metric);
    const scoreOutput = row.closest('.score-editor-group')?.querySelector('.score-editor-group-score');
    if (scoreOutput) {
      scoreOutput.textContent = Number.isFinite(updatedValue)
        ? `${formatScore(updatedValue)} / ${data.systemConfig.limits.scoreMax}`
        : '未評分';
    }
  });

  row.append(meta, slider);
  return row;
}