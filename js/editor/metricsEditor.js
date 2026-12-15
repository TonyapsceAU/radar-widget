import {renderEntityListView,renderEntityDetailView} from './editorPanel.js';

export function renderMetricsEditor(data, state, handlers) {
    const editorBody = document.getElementById('editorContent');
    if (!editorBody) return;
    editorBody.replaceChildren();

    const title = document.getElementById('editorTitle');
    if (title) {
        title.textContent = '指標編輯器';
    }

    const metrics = data.metrics || [];
    const content = document.createElement('div');
    content.className = 'faction-editor-content';

    if (!state.activeMetricId) {
        renderEntityListView(content, {
            items: metrics,
            addLabel: '+ Add Metric',
            onSelect: (metricId) => handlers.onSelectMetricEditor(metricId),
            onDelete: (metricId) => handlers.onDeleteMetricItem(metricId),
            onAdd: () => handlers.onAddMetricItem()
        });
        editorBody.appendChild(content);
        return;
    }

    const metric = metrics.find((item) => item.id === state.activeMetricId);
    if (!metric) {
        state.activeMetricId = null;
        state.activeSubMetricId = null;
        renderEntityListView(content, {
            items: metrics,
            addLabel: '+ Add Metric',
            onSelect: (metricId) => handlers.onSelectMetricEditor(metricId),
            onDelete: (metricId) => handlers.onDeleteMetricItem(metricId),
            onAdd: () => handlers.onAddMetricItem()
        });
        editorBody.appendChild(content);
        return;
    }

    metric.subMetrics = metric.subMetrics || [];

    if (state.activeSubMetricId) {
        const subMetric = metric.subMetrics.find((item) => item.id === state.activeSubMetricId);
        if (!subMetric) {
            state.activeSubMetricId = null;
        } else {
            renderSubMetricCard(metric, subMetric, handlers, content);
            editorBody.appendChild(content);
            return;
        }
    }

    renderMetricCard(metric, handlers, content);
    editorBody.appendChild(content);
}

function renderMetricCard(metric, handlers, content) {
    renderEntityDetailView(content, {
        primaryField: {
            label: 'Name',
            value: metric.name,
            onInput: (val) => handlers.onUpdateMetricField(metric.id, 'name', val)
        },
        fields: [
            {
                label: 'ID',
                value: metric.id,
                onChange: (val, input) => {
                    const trimmed = val.trim();
                    if (!trimmed) {
                        input.value = metric.id;
                        return;
                    }
                    handlers.onUpdateMetricField(metric.id, 'id', trimmed);
                }
            },
            {
                label: 'Weight',
                value: metric.weight ?? 1,
                options: { type: 'number', min: 0, max: 10, step: 0.05 },
                onInput: (val) => {
                    const parsed = Number(val);
                    if (Number.isFinite(parsed)) {
                        handlers.onUpdateMetricField(metric.id, 'weight', parsed);
                    }
                }
            }
        ],
        description: {
            label: 'Description',
            value: metric.desc || '',
            onInput: (val) => handlers.onUpdateMetricField(metric.id, 'desc', val)
        },
        backLabel: 'Back to List',
        onBack: () => handlers.onBackToMetricList()
    });

    const detail = content.querySelector('.branch-detail');
    if (!detail) return;

    const subSection = document.createElement('div');
    subSection.className = 'branch-detail';

    const subHeader = document.createElement('div');
    subHeader.className = 'controls-row-title';
    subHeader.textContent = 'Sub-Metrics';
    subSection.appendChild(subHeader);

    const subContainer = document.createElement('div');
    renderEntityListView(subContainer, {
        items: metric.subMetrics,
        addLabel: '+ Add Sub-Metric',
        onSelect: (subMetricId) => handlers.onSelectSubMetricEditor(metric.id, subMetricId),
        onDelete: (subMetricId) => handlers.onDeleteSubMetricItem(metric.id, subMetricId),
        onAdd: () => handlers.onAddSubMetricItem(metric.id)
    });

    subSection.appendChild(subContainer);
    detail.appendChild(subSection);
}

function renderSubMetricCard(metric, subMetric, handlers, content) {
    renderEntityDetailView(content, {
        primaryField: {
            label: 'Name',
            value: subMetric.name,
            onInput: (val) => handlers.onUpdateSubMetricField(metric.id, subMetric.id, 'name', val)
        },
        fields: [
            {
                label: 'ID',
                value: subMetric.id,
                onChange: (val, input) => {
                    const trimmed = val.trim();
                    if (!trimmed) {
                        input.value = subMetric.id;
                        return;
                    }
                    handlers.onUpdateSubMetricField(metric.id, subMetric.id, 'id', trimmed);
                }
            },
            {
                label: 'Weight',
                value: subMetric.weight ?? 0.25,
                options: { type: 'number', min: 0, max: 10, step: 0.05 },
                onInput: (val) => {
                    const parsed = Number(val);
                    if (Number.isFinite(parsed)) {
                        handlers.onUpdateSubMetricField(metric.id, subMetric.id, 'weight', parsed);
                    }
                }
            }
        ],
        description: {
            label: 'Description',
            value: subMetric.desc || '',
            onInput: (val) => handlers.onUpdateSubMetricField(metric.id, subMetric.id, 'desc', val)
        },
        backLabel: 'Back to Metric',
        onBack: () => handlers.onBackToMetricCard()
    });
}