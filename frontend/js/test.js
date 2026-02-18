/**
 * 闪卡测试页面脚本
 */

// API 基础地址
const API_BASE = 'http://localhost:8000';
let selectedColor = '#4F46E5';
let editSelectedColor = '#4F46E5';

// 页面加载时初始化
document.addEventListener('DOMContentLoaded', () => {
    checkHealth();
    loadDecks();
    loadCards();
    initColorPicker();
    initMarkdownEditors();
});

// 初始化颜色选择器
function initColorPicker() {
    document.querySelectorAll('#colorPicker .color-option').forEach(el => {
        el.addEventListener('click', () => {
            document.querySelectorAll('#colorPicker .color-option').forEach(e => e.classList.remove('selected'));
            el.classList.add('selected');
            selectedColor = el.dataset.color;
        });
    });

    document.querySelectorAll('#editColorPicker .color-option').forEach(el => {
        el.addEventListener('click', () => {
            document.querySelectorAll('#editColorPicker .color-option').forEach(e => e.classList.remove('selected'));
            el.classList.add('selected');
            editSelectedColor = el.dataset.color;
        });
    });
}

// 检查后端服务状态
async function checkHealth() {
    try {
        const response = await fetch(`${API_BASE}/api/health`);
        const data = await response.json();
        if (data.status === 'ok') {
            document.getElementById('statusIndicator').classList.add('connected');
            document.getElementById('statusText').textContent = '后端服务已连接';
        }
    } catch (error) {
        document.getElementById('statusText').textContent = '后端服务未启动，请先运行 python main.py';
        console.error('后端服务连接失败:', error);
    }
}

// 显示 Toast 消息
function showToast(message, type = 'success') {
    const toast = document.getElementById('toast');
    const toastMessage = document.getElementById('toastMessage');
    toast.className = `toast ${type}`;
    toastMessage.textContent = message;
    toast.classList.add('show');
    setTimeout(() => toast.classList.remove('show'), 3000);
}

// 打开模态框
function openModal(modalId) {
    document.getElementById(modalId).classList.add('show');
    // 重新初始化模态框中的 Markdown 编辑器
    setTimeout(() => initMarkdownEditors(), 100);
}

// 关闭模态框
function closeModal(modalId) {
    document.getElementById(modalId).classList.remove('show');
}

// 创建闪卡组
async function createDeck() {
    const name = document.getElementById('deckName').value.trim();
    const description = document.getElementById('deckDescription').value.trim();

    if (!name) {
        showToast('请输入闪卡组名称', 'error');
        return;
    }

    try {
        const response = await fetch(`${API_BASE}/api/flashcard/decks`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                name,
                description,
                color: selectedColor
            })
        });

        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.detail || '创建失败');
        }

        showToast('闪卡组创建成功');
        document.getElementById('deckName').value = '';
        document.getElementById('deckDescription').value = '';
        loadDecks();
    } catch (error) {
        showToast(error.message, 'error');
    }
}

// 加载闪卡组列表
async function loadDecks() {
    try {
        const response = await fetch(`${API_BASE}/api/flashcard/decks`);
        const data = await response.json();

        // 更新下拉选择框
        const deckSelect = document.getElementById('deckSelect');
        const filterDeck = document.getElementById('filterDeck');
        const editCardDeck = document.getElementById('editCardDeck');

        deckSelect.innerHTML = '<option value="">-- 选择已有闪卡组 --</option>';
        filterDeck.innerHTML = '<option value="">全部闪卡组</option>';
        editCardDeck.innerHTML = '';

        data.items.forEach(deck => {
            deckSelect.innerHTML += `<option value="${deck.id}">${deck.name}</option>`;
            filterDeck.innerHTML += `<option value="${deck.id}">${deck.name}</option>`;
            editCardDeck.innerHTML += `<option value="${deck.id}">${deck.name}</option>`;
        });

        // 渲染列表
        const listContainer = document.getElementById('deckList');
        if (data.items.length === 0) {
            listContainer.innerHTML = `
                <div class="empty-state">
                    <span class="material-icons-outlined">folder_open</span>
                    <p>暂无闪卡组</p>
                </div>
            `;
            return;
        }

        listContainer.innerHTML = data.items.map(deck => `
            <div class="list-item">
                <div class="list-item-icon" style="background: ${deck.color}20; color: ${deck.color};">
                    <span class="material-icons-outlined">folder</span>
                </div>
                <div class="list-item-content">
                    <div class="list-item-title">${deck.name}</div>
                    <div class="list-item-subtitle">${deck.description || '暂无描述'}</div>
                    <div class="list-item-meta">
                        <span><span class="material-icons-outlined" style="font-size: 14px; vertical-align: middle;">style</span> ${deck.flashcard_count} 张闪卡</span>
                        <span>ID: ${deck.id}</span>
                    </div>
                </div>
                <div class="list-item-actions">
                    <button class="icon-btn" onclick="openEditDeckModal(${deck.id}, '${escapeJs(deck.name)}', '${escapeJs(deck.description || '')}', '${deck.color}')">
                        <span class="material-icons-outlined">edit</span>
                    </button>
                    <button class="icon-btn danger" onclick="deleteDeck(${deck.id})">
                        <span class="material-icons-outlined">delete</span>
                    </button>
                </div>
            </div>
        `).join('');
    } catch (error) {
        console.error('加载闪卡组失败:', error);
    }
}

// 打开编辑闪卡组模态框
function openEditDeckModal(id, name, description, color) {
    document.getElementById('editDeckId').value = id;
    document.getElementById('editDeckName').value = name;
    document.getElementById('editDeckDescription').value = description;
    editSelectedColor = color;

    document.querySelectorAll('#editColorPicker .color-option').forEach(el => {
        el.classList.toggle('selected', el.dataset.color === color);
    });

    openModal('editDeckModal');
}

// 更新闪卡组
async function updateDeck() {
    const id = document.getElementById('editDeckId').value;
    const name = document.getElementById('editDeckName').value.trim();
    const description = document.getElementById('editDeckDescription').value.trim();

    if (!name) {
        showToast('请输入闪卡组名称', 'error');
        return;
    }

    try {
        const response = await fetch(`${API_BASE}/api/flashcard/decks/${id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                name,
                description,
                color: editSelectedColor
            })
        });

        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.detail || '更新失败');
        }

        showToast('闪卡组更新成功');
        closeModal('editDeckModal');
        loadDecks();
    } catch (error) {
        showToast(error.message, 'error');
    }
}

// 删除闪卡组
async function deleteDeck(id) {
    if (!confirm('确定要删除这个闪卡组吗？组内所有闪卡也会被删除。')) {
        return;
    }

    try {
        const response = await fetch(`${API_BASE}/api/flashcard/decks/${id}`, {
            method: 'DELETE'
        });

        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.detail || '删除失败');
        }

        showToast('闪卡组删除成功');
        loadDecks();
        loadCards();
    } catch (error) {
        showToast(error.message, 'error');
    }
}

// 创建闪卡
async function createCard() {
    const deckId = document.getElementById('deckSelect').value;
    const newDeckName = document.getElementById('newDeckName').value.trim();
    const newDeckDescription = document.getElementById('newDeckDescription').value.trim();
    const front = document.getElementById('cardFront').value.trim();
    const back = document.getElementById('cardBack').value.trim();
    const tags = document.getElementById('cardTags').value.trim();

    if (!front || !back) {
        showToast('请填写闪卡的正面和背面内容', 'error');
        return;
    }

    if (!deckId && !newDeckName) {
        showToast('请选择一个闪卡组或输入新闪卡组名称', 'error');
        return;
    }

    const payload = {
        deck_id: deckId ? parseInt(deckId) : 0,
        front,
        back,
        tags: tags || null
    };

    if (newDeckName) {
        payload.new_deck_name = newDeckName;
        payload.new_deck_description = newDeckDescription || null;
        payload.new_deck_color = selectedColor;
    }

    try {
        const response = await fetch(`${API_BASE}/api/flashcard/cards`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });

        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.detail || '创建失败');
        }

        showToast('闪卡创建成功');
        document.getElementById('cardFront').value = '';
        document.getElementById('cardBack').value = '';
        document.getElementById('cardTags').value = '';
        document.getElementById('newDeckName').value = '';
        document.getElementById('newDeckDescription').value = '';
        loadDecks();
        loadCards();
    } catch (error) {
        showToast(error.message, 'error');
    }
}

// 加载闪卡列表
async function loadCards() {
    const deckId = document.getElementById('filterDeck').value;
    const url = deckId ? `${API_BASE}/api/flashcard/cards?deck_id=${deckId}` : `${API_BASE}/api/flashcard/cards`;

    try {
        const response = await fetch(url);
        const data = await response.json();

        const listContainer = document.getElementById('cardList');
        if (data.items.length === 0) {
            listContainer.innerHTML = `
                <div class="empty-state">
                    <span class="material-icons-outlined">style</span>
                    <p>暂无闪卡</p>
                </div>
            `;
            return;
        }

        // 获取闪卡组名称映射
        const decksResponse = await fetch(`${API_BASE}/api/flashcard/decks`);
        const decksData = await decksResponse.json();
        const deckMap = {};
        decksData.items.forEach(d => deckMap[d.id] = d.name);

        listContainer.innerHTML = data.items.map(card => `
            <div class="flashcard-item">
                <div class="flashcard-header">
                    <span class="flashcard-meta">所属: ${deckMap[card.deck_id] || '未知'} | ID: ${card.id}</span>
                    <div class="list-item-actions" style="margin: 0;">
                        <button class="icon-btn" onclick="openEditCardModal(${card.id}, ${card.deck_id})">
                            <span class="material-icons-outlined">edit</span>
                        </button>
                        <button class="icon-btn danger" onclick="deleteCard(${card.id})">
                            <span class="material-icons-outlined">delete</span>
                        </button>
                    </div>
                </div>
                <div class="flashcard-section">
                    <div class="flashcard-section-title">
                        <span class="material-icons-outlined" style="font-size: 14px;">help_outline</span>
                        问题
                    </div>
                    <div class="flashcard-section-content front">
                        <div class="markdown-body">${renderMarkdown(card.front)}</div>
                    </div>
                </div>
                <div class="flashcard-section">
                    <div class="flashcard-section-title">
                        <span class="material-icons-outlined" style="font-size: 14px;">check_circle</span>
                        答案
                    </div>
                    <div class="flashcard-section-content back">
                        <div class="markdown-body">${renderMarkdown(card.back)}</div>
                    </div>
                </div>
                ${card.tags ? `
                    <div class="flashcard-tags">
                        ${card.tags.split(',').map(tag => `<span class="tag">${tag.trim()}</span>`).join('')}
                    </div>
                ` : ''}
            </div>
        `).join('');
    } catch (error) {
        console.error('加载闪卡失败:', error);
    }
}

// JS 字符串转义
function escapeJs(text) {
    return text.replace(/\\/g, '\\\\')
               .replace(/'/g, "\\'")
               .replace(/"/g, '\\"')
               .replace(/\n/g, '\\n')
               .replace(/\r/g, '\\r');
}

// 打开编辑闪卡模态框
async function openEditCardModal(id, deckId) {
    try {
        // 获取闪卡详情
        const response = await fetch(`${API_BASE}/api/flashcard/cards/${id}`);
        const card = await response.json();

        document.getElementById('editCardId').value = id;
        document.getElementById('editCardDeck').value = deckId;
        document.getElementById('editCardFront').value = card.front;
        document.getElementById('editCardBack').value = card.back;
        document.getElementById('editCardTags').value = card.tags || '';

        openModal('editCardModal');
    } catch (error) {
        showToast('获取闪卡信息失败', 'error');
    }
}

// 更新闪卡
async function updateCard() {
    const id = document.getElementById('editCardId').value;
    const deckId = document.getElementById('editCardDeck').value;
    const front = document.getElementById('editCardFront').value.trim();
    const back = document.getElementById('editCardBack').value.trim();
    const tags = document.getElementById('editCardTags').value.trim();

    if (!front || !back) {
        showToast('请填写闪卡的正面和背面内容', 'error');
        return;
    }

    try {
        const response = await fetch(`${API_BASE}/api/flashcard/cards/${id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                deck_id: parseInt(deckId),
                front,
                back,
                tags: tags || null
            })
        });

        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.detail || '更新失败');
        }

        showToast('闪卡更新成功');
        closeModal('editCardModal');
        loadCards();
    } catch (error) {
        showToast(error.message, 'error');
    }
}

// 删除闪卡
async function deleteCard(id) {
    if (!confirm('确定要删除这张闪卡吗？')) {
        return;
    }

    try {
        const response = await fetch(`${API_BASE}/api/flashcard/cards/${id}`, {
            method: 'DELETE'
        });

        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.detail || '删除失败');
        }

        showToast('闪卡删除成功');
        loadCards();
        loadDecks();
    } catch (error) {
        showToast(error.message, 'error');
    }
}

// 清空表单
function clearForm() {
    document.getElementById('deckName').value = '';
    document.getElementById('deckDescription').value = '';
    document.getElementById('deckSelect').value = '';
    document.getElementById('newDeckName').value = '';
    document.getElementById('newDeckDescription').value = '';
    document.getElementById('cardFront').value = '';
    document.getElementById('cardBack').value = '';
    document.getElementById('cardTags').value = '';
}
