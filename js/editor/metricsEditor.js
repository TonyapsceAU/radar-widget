export function renderMetricsEditor() {
    const editorBody =
        document.getElementById(
            'editorContent'
        );

    if (!editorBody) return;

    editorBody.replaceChildren();

    const title =
        document.getElementById(
            'editorTitle'
        );

    if (title) {
        title.textContent =
            '指標編輯器';
    }

    const placeholder =
        document.createElement('p');

    placeholder.textContent =
        '指標編輯器開發中';

    editorBody.appendChild(
        placeholder
    );
}