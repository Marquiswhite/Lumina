/**
 * 导入导出功能脚本
 */

const API_BASE = 'http://localhost:8000/api/flashcard';

let selectedFile = null;
let formatHelpData = null;
let decksData = [];

// 页面加载时初始化
document.addEventListener('DOMContentLoaded', async () => {
    initTabs();
    initFileUpload();
    await loadFormatHelp();
    await loadDecks();
});

// 初始化标签页
function initTabs() {
    const tabBtns = document.querySelectorAll('.tab-btn');
    const tabPanels = document.querySelectorAll('.tab-panel');

    tabBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            const tabId = btn.dataset.tab;
            
            tabBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            
            tabPanels.forEach(panel => {
                panel.classList.remove('active');
                if (panel.id === `${tabId}-panel`) {
                    panel.classList.add('active');
                }
            });
        });
    });

    const helpTabBtns = document.querySelectorAll('.help-tab-btn');
    helpTabBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            helpTabBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            showFormatHelp(btn.dataset.help);
        });
    });
}

// 初始化文件上传
function initFileUpload() {
    const dropZone = document.getElementById('fileDropZone');
    const fileInput = document.getElementById('fileInput');

    dropZone.addEventListener('click', () => fileInput.click());

    fileInput.addEventListener('change', (e) => {
        if (e.target.files.length > 0) {
            handleFile(e.target.files[0]);
        }
    });

    dropZone.addEventListener('dragover', (e) => {
        e.preventDefault();
        dropZone.classList.add('dragover');
    });

    dropZone.addEventListener('dragleave', () => {
        dropZone.classList.remove('dragover');
    });

    dropZone.addEventListener('drop', (e) => {
        e.preventDefault();
        dropZone.classList.remove('dragover');
        if (e.dataTransfer.files.length > 0) {
            handleFile(e.dataTransfer.files[0]);
        }
    });
}

// 处理文件
function handleFile(file) {
    const validExtensions = ['.txt', '.md', '.csv'];
    const ext = file.name.substring(file.name.lastIndexOf('.')).toLowerCase();
    
    if (!validExtensions.includes(ext)) {
        showToast('请选择 .txt, .md 或 .csv 格式的文件', 'error');
        return;
    }

    selectedFile = file;
    
    document.getElementById('fileDropZone').style.display = 'none';
    document.getElementById('fileInfo').style.display = 'flex';
    document.getElementById('fileName').textContent = file.name;
    document.getElementById('importBtn').disabled = false;
}

// 清除文件
function clearFile() {
    selectedFile = null;
    document.getElementById('fileInput').value = '';
    document.getElementById('fileDropZone').style.display = 'block';
    document.getElementById('fileInfo').style.display = 'none';
    document.getElementById('importBtn').disabled = true;
}

// 加载闪卡组列表
async function loadDecks() {
    try {
        const response = await fetch(`${API_BASE}/decks`);
        const data = await response.json();
        decksData = data.items || [];
        
        const select = document.getElementById('existingDeckSelect');
        select.innerHTML = '<option value="">请选择闪卡组</option>';
        decksData.forEach(deck => {
            select.innerHTML += `<option value="${deck.id}">${deck.name} (${deck.flashcard_count} 张)</option>`;
        });
    } catch (error) {
        console.error('加载闪卡组失败:', error);
    }
}

// 切换闪卡组选择
function toggleDeckSelection() {
    const option = document.querySelector('input[name="deck-option"]:checked').value;
    
    document.getElementById('existingDeckGroup').style.display = option === 'existing' ? 'block' : 'none';
    document.getElementById('newDeckGroup').style.display = option === 'new' ? 'block' : 'none';
}

// 导出闪卡
async function exportFlashcards() {
    const format = document.querySelector('input[name="export-format"]:checked').value;
    const mode = document.querySelector('input[name="export-mode"]:checked').value;

    try {
        showToast('正在导出...', 'success');
        
        const response = await fetch(`${API_BASE}/export/${format}?mode=${mode}`);
        
        if (!response.ok) {
            throw new Error('导出失败');
        }

        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `flashcards_${mode}.${format}`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);

        showToast('导出成功！', 'success');
    } catch (error) {
        console.error('导出失败:', error);
        showToast('导出失败，请重试', 'error');
    }
}

// 导入闪卡
async function importFlashcards() {
    if (!selectedFile) {
        showToast('请先选择文件', 'error');
        return;
    }

    const format = document.querySelector('input[name="import-format"]:checked').value;
    const mode = document.querySelector('input[name="import-mode"]:checked').value;
    const deckOption = document.querySelector('input[name="deck-option"]:checked').value;

    // 构建请求体
    const requestBody = {
        content: await readFileContent(selectedFile)
    };

    if (deckOption === 'existing') {
        const deckId = document.getElementById('existingDeckSelect').value;
        if (!deckId) {
            showToast('请选择目标闪卡组', 'error');
            return;
        }
        requestBody.target_deck_id = parseInt(deckId);
    } else if (deckOption === 'new') {
        const deckName = document.getElementById('newDeckName').value.trim();
        if (!deckName) {
            showToast('请输入新闪卡组名称', 'error');
            return;
        }
        requestBody.create_new_deck = deckName;
    }

    try {
        showToast('正在导入...', 'success');
        
        const response = await fetch(`${API_BASE}/import/${format}?mode=${mode}`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(requestBody)
        });

        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.detail || '导入失败');
        }

        const result = await response.json();
        
        showToast(`导入成功！导入 ${result.imported} 张，跳过 ${result.skipped} 张重复`, 'success');
        
        clearFile();
        await loadDecks(); // 刷新闪卡组列表
        
    } catch (error) {
        console.error('导入失败:', error);
        showToast(`导入失败: ${error.message}`, 'error');
    }
}

// 读取文件内容
function readFileContent(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = (e) => resolve(e.target.result);
        reader.onerror = (e) => reject(e);
        reader.readAsText(file);
    });
}

// 加载格式帮助
async function loadFormatHelp() {
    try {
        const response = await fetch(`${API_BASE}/import/format-help`);
        if (response.ok) {
            formatHelpData = await response.json();
            showFormatHelp('txt');
        }
    } catch (error) {
        console.error('加载格式帮助失败:', error);
    }
}

// 显示格式帮助
function showFormatHelp(format) {
    if (!formatHelpData || !formatHelpData[format]) return;

    const data = formatHelpData[format];
    const container = document.getElementById('help-content');

    let html = `
        <div class="help-section">
            <h4>
                <span class="material-icons-outlined">info</span>
                简单模式
            </h4>
            <p>${data.simple.description}</p>
            <div class="code-block">${escapeHtml(data.simple.format)}</div>
            <ul class="help-tips">
                ${data.simple.tips.map(tip => `<li>${tip}</li>`).join('')}
            </ul>
        </div>
        <div class="help-section">
            <h4>
                <span class="material-icons-outlined">backup</span>
                完整模式
            </h4>
            <p>${data.full.description}</p>
            <div class="code-block">${escapeHtml(data.full.format)}</div>
            <ul class="help-tips">
                ${data.full.tips.map(tip => `<li>${tip}</li>`).join('')}
            </ul>
        </div>
    `;

    container.innerHTML = html;
}

// HTML 转义
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// 显示提示
function showToast(message, type = 'success') {
    const toast = document.getElementById('toast');
    const toastMessage = document.getElementById('toastMessage');
    const toastIcon = document.getElementById('toastIcon');

    toast.className = `toast ${type}`;
    toastMessage.textContent = message;
    toastIcon.textContent = type === 'success' ? 'check_circle' : 'error';

    toast.classList.add('show');
    setTimeout(() => toast.classList.remove('show'), 3000);
}
