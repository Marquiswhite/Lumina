/**
 * Markdown 渲染工具
 */

// 配置 marked
function initMarked() {
    marked.setOptions({
        highlight: function(code, lang) {
            if (lang && hljs.getLanguage(lang)) {
                return hljs.highlight(code, { language: lang }).value;
            }
            return hljs.highlightAuto(code).value;
        },
        breaks: true,
        gfm: true
    });
}

// 渲染数学公式到元素
function renderMathToElement(element) {
    renderMathInElement(element, {
        delimiters: [
            {left: '$$', right: '$$', display: true},
            {left: '$', right: '$', display: false},
            {left: '\\[', right: '\\]', display: true},
            {left: '\\(', right: '\\)', display: false}
        ],
        throwOnError: false
    });
}

// 渲染 Markdown 并处理数学公式
function renderMarkdownWithMath(text) {
    if (!text) return '';
    let html = marked.parse(text);
    const tempDiv = document.createElement('div');
    tempDiv.innerHTML = html;
    renderMathToElement(tempDiv);
    return tempDiv.innerHTML;
}

// 渲染 Markdown（带数学公式支持）
function renderMarkdown(text) {
    if (!text) return '';
    return renderMarkdownWithMath(text);
}

// 初始化 Markdown 编辑器
function initMarkdownEditors() {
    document.querySelectorAll('.md-editor-tabs').forEach(tabs => {
        const tabBtns = tabs.querySelectorAll('.md-editor-tab');
        const container = tabs.closest('.md-editor-container');
        const textarea = container.querySelector('textarea');

        tabBtns.forEach((btn, index) => {
            btn.addEventListener('click', () => {
                // 切换 tab 状态
                tabBtns.forEach(b => b.classList.remove('active'));
                btn.classList.add('active');

                const contentDiv = container.querySelector('.md-editor-content');
                const isPreview = index === 1;

                if (isPreview) {
                    // 显示预览
                    const markdown = textarea.value;
                    const html = renderMarkdownWithMath(markdown);
                    contentDiv.innerHTML = `<div class="md-preview"><div class="markdown-body">${html}</div></div>`;
                } else {
                    // 显示编辑器
                    contentDiv.innerHTML = '';
                    contentDiv.appendChild(textarea);
                    textarea.style.display = 'block';
                }
            });
        });
    });

    // 为所有 textarea 添加实时预览更新
    document.querySelectorAll('.md-editor-textarea').forEach(textarea => {
        textarea.addEventListener('input', () => {
            // 如果当前是预览模式，更新预览
            const container = textarea.closest('.md-editor-container');
            const activeTab = container.querySelector('.md-editor-tab.active');
            if (activeTab && activeTab.textContent.includes('预览')) {
                const contentDiv = container.querySelector('.md-editor-content');
                const markdown = textarea.value;
                const html = renderMarkdownWithMath(markdown);
                contentDiv.innerHTML = `<div class="md-preview"><div class="markdown-body">${html}</div></div>`;
            }
        });
    });
}

// 页面加载时初始化
document.addEventListener('DOMContentLoaded', () => {
    initMarked();
});
