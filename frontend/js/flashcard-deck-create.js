/**
 * 闪卡组创建/编辑页面脚本
 */

const DECK_API = 'http://localhost:8000/api/flashcard';
let selectedColor = '#4F46E5';
let editMode = false;
let editDeckId = null;

// 页面加载时初始化
document.addEventListener('DOMContentLoaded', () => {
    initColorPicker();
    checkEditMode();
});

// 检查是否为编辑模式
function checkEditMode() {
    const urlParams = new URLSearchParams(window.location.search);
    editDeckId = urlParams.get('id');
    
    if (editDeckId) {
        editMode = true;
        loadDeckData();
        updateUIForEditMode();
    }
}

// 更新 UI 为编辑模式
function updateUIForEditMode() {
    document.getElementById('pageTitle').textContent = '编辑闪卡组';
    document.getElementById('formTitle').textContent = '编辑闪卡组';
    document.getElementById('pageIcon').textContent = 'edit';
    
    // 更新底部按钮
    const footerButtons = document.getElementById('footerButtons');
    footerButtons.innerHTML = `
        <button class="btn btn-primary" onclick="updateDeck()">
            <span class="material-icons-outlined">check</span>
            保存修改
        </button>
    `;
}

// 加载闪卡组数据
async function loadDeckData() {
    try {
        const response = await fetch(`${DECK_API}/decks/${editDeckId}`);
        if (!response.ok) {
            throw new Error('闪卡组不存在');
        }
        
        const deck = await response.json();
        
        // 填充表单
        document.getElementById('deckName').value = deck.name || '';
        document.getElementById('deckDescription').value = deck.description || '';
        
        // 设置颜色
        if (deck.color) {
            selectedColor = deck.color;
            document.querySelectorAll('#colorPicker .color-option').forEach(el => {
                el.classList.remove('selected');
                if (el.dataset.color === deck.color) {
                    el.classList.add('selected');
                }
            });
        }
        
    } catch (error) {
        console.error('加载闪卡组失败:', error);
        showToast('加载闪卡组失败', 'error');
        setTimeout(() => window.location.href = 'flashcard.html', 1500);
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

// 创建闪卡组
async function createDeck() {
    const name = document.getElementById('deckName').value.trim();
    const description = document.getElementById('deckDescription').value.trim();

    if (!name) {
        showToast('请输入闪卡组名称', 'error');
        return;
    }

    try {
        const response = await fetch(`${DECK_API}/decks`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                name,
                description: description || null,
                color: selectedColor
            })
        });

        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.detail || '创建失败');
        }

        showToast('闪卡组创建成功');
        clearForm();
    } catch (error) {
        showToast(error.message, 'error');
    }
}

// 更新闪卡组
async function updateDeck() {
    const name = document.getElementById('deckName').value.trim();
    const description = document.getElementById('deckDescription').value.trim();

    if (!name) {
        showToast('请输入闪卡组名称', 'error');
        return;
    }

    try {
        const response = await fetch(`${DECK_API}/decks/${editDeckId}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                name,
                description: description || null,
                color: selectedColor
            })
        });

        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.detail || '更新失败');
        }

        showToast('闪卡组更新成功');
        
        // 跳转回闪卡模块
        setTimeout(() => {
            window.location.href = 'flashcard.html';
        }, 1000);
    } catch (error) {
        showToast(error.message, 'error');
    }
}

// 创建并添加闪卡
async function createAndAddCards() {
    const name = document.getElementById('deckName').value.trim();
    const description = document.getElementById('deckDescription').value.trim();

    if (!name) {
        showToast('请输入闪卡组名称', 'error');
        return;
    }

    try {
        const response = await fetch(`${DECK_API}/decks`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                name,
                description: description || null,
                color: selectedColor
            })
        });

        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.detail || '创建失败');
        }

        const data = await response.json();
        showToast('闪卡组创建成功，正在跳转...');

        setTimeout(() => {
            window.location.href = `flashcard-create.html?deck_id=${data.id}`;
        }, 1000);
    } catch (error) {
        showToast(error.message, 'error');
    }
}

// 清空表单
function clearForm() {
    document.getElementById('deckName').value = '';
    document.getElementById('deckDescription').value = '';
    document.querySelectorAll('#colorPicker .color-option').forEach(e => e.classList.remove('selected'));
    document.querySelector('#colorPicker .color-option').classList.add('selected');
    selectedColor = '#4F46E5';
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
