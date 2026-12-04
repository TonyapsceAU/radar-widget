export function renderFactionsEditor() {
    console.log("hi")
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
            '體系編輯器';
    }

    const placeholder =
        document.createElement('p');

    placeholder.textContent =
        '體系編輯器開發中';

    editorBody.appendChild(
        placeholder
    );
}