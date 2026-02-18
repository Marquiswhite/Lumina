/**
 * 新建闪卡页面脚本
 */

const CREATE_API = 'http://localhost:8000/api/flashcard';
let selectedColor = '#4F46E5';

// 页面加载时初始化
document.addEventListener('DOMContentLoaded', () => {
    loadDecks();
    initColorPicker();
    initMarkdownEditors();
});

// 加载闪卡组列表
async function loadDecks() {
    try {
        const response = await fetch(`${CREATE_API}/decks`);
        const data = await response.json();

        const deckSelect = document.getElementById('deckSelect');
        deckSelect.innerHTML = '<option value="">-- 选择已有闪卡组 --</option>';

        data.items.forEach(deck => {
            deckSelect.innerHTML += `<option value="${deck.id}">${deck.name}</option>`;
        });
    } catch (error) {
        console.error('加载闪卡组失败:', error);
    }
}

// 初始化颜色选择器
function initColorPicker() {
    document.querySelectorAll('#colorPicker .color-option').forEach(el => {
        el.addEventListener('click', () => {
            document.querySelectorAll('#colorPicker .color-option').forEach(e => e.classList.remove('selected'));
            el.classList.add('selected');
            selectedColor = el.dataset.color;
        });
    });
}

// 创建闪卡
async function createCard() {
    const deckId = document.getElementById('deckSelect').value;
    const newDeckName = document.getElementById('newDeckName').value.trim();
    const newDeckDescription = document.getElementById('newDeckDescription').value.trim();
    const front = document.getElementById('cardFront').value.trim();
    const back = document.getElementById('cardBack').value.trim();
    const tags = document.getElementById('cardTags').value.trim();

    // 验证
    if (!front || !back) {
        showToast('请填写闪卡的正面和背面内容', 'error');
        return;
    }

    if (!deckId && !newDeckName) {
        showToast('请选择一个闪卡组或输入新闪卡组名称', 'error');
        return;
    }

    // 构建请求数据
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
        const response = await fetch(`${CREATE_API}/cards`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });

        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.detail || '创建失败');
        }

        showToast('闪卡创建成功');

        // 清空表单
        document.getElementById('cardFront').value = '';
        document.getElementById('cardBack').value = '';
        document.getElementById('cardTags').value = '';
        document.getElementById('newDeckName').value = '';
        document.getElementById('newDeckDescription').value = '';

        // 重新加载闪卡组列表
        loadDecks();
    } catch (error) {
        showToast(error.message, 'error');
    }
}

// 创建并继续
async function createAndContinue() {
    await createCard();
    // 保持表单状态，只清空内容
    document.getElementById('cardFront').value = '';
    document.getElementById('cardBack').value = '';
    document.getElementById('cardTags').value = '';
    // 聚焦到正面输入框
    document.getElementById('cardFront').focus();
}

// 清空表单
function clearForm() {
    document.getElementById('deckSelect').value = '';
    document.getElementById('newDeckName').value = '';
    document.getElementById('newDeckDescription').value = '';
    document.getElementById('cardFront').value = '';
    document.getElementById('cardBack').value = '';
    document.getElementById('cardTags').value = '';
}

// 显示 Toast 消息
function showToast(message, type = 'success') {
    const toast = document.getElementById('toast');
    if (!toast) {
        alert(message);
        return;
    }

    const toastMessage = document.getElementById('toastMessage');
    toast.className = `toast ${type}`;
    toastMessage.textContent = message;
    toast.classList.add('show');
    setTimeout(() => toast.classList.remove('show'), 3000);
}
