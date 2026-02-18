/**
 * 闪卡模块脚本
 */

const FLASHCARD_API = 'http://localhost:8000/api/flashcard';

// 页面加载时初始化
document.addEventListener('DOMContentLoaded', () => {
    loadDecks();
    initDeckCardEvents();
});

// 初始化闪卡组卡片事件（使用事件委托）
function initDeckCardEvents() {
    const container = document.getElementById('deckGrid');
    if (!container) return;
    
    container.addEventListener('click', (e) => {
        // 查找最近的 deck-card 元素
        const deckCard = e.target.closest('.deck-card');
        if (!deckCard) return;
        
        // 检查是否点击了编辑或删除按钮
        const editBtn = e.target.closest('.edit-deck-btn');
        const deleteBtn = e.target.closest('.delete-deck-btn');
        
        if (deleteBtn) {
            e.stopPropagation();
            const deckId = parseInt(deleteBtn.dataset.id);
            deleteDeck(deckId);
            return;
        }
        
        if (editBtn) {
            e.stopPropagation();
            const deckId = parseInt(editBtn.dataset.id);
            editDeck(deckId);
            return;
        }
        
        // 点击卡片本身，跳转到详情页
        const deckId = parseInt(deckCard.dataset.id);
        if (deckId) {
            viewDeck(deckId);
        }
    });
}

// 加载闪卡组列表
async function loadDecks() {
    try {
        const response = await fetch(`${FLASHCARD_API}/decks`);
        const data = await response.json();

        const container = document.getElementById('deckGrid');
        const emptyState = document.getElementById('emptyDecks');

        if (data.items.length === 0) {
            container.innerHTML = '';
            emptyState.style.display = 'block';
            return;
        }

        emptyState.style.display = 'none';
        container.innerHTML = data.items.map(deck => `
            <div class="deck-card" data-id="${deck.id}">
                <div class="deck-card-header">
                    <div class="deck-card-icon" style="background: ${deck.color}20; color: ${deck.color};">
                        <span class="material-icons-outlined">folder</span>
                    </div>
                    <div class="deck-card-actions">
                        <button class="icon-btn edit-deck-btn" data-id="${deck.id}" title="编辑">
                            <span class="material-icons-outlined">edit</span>
                        </button>
                        <button class="icon-btn danger delete-deck-btn" data-id="${deck.id}" title="删除">
                            <span class="material-icons-outlined">delete</span>
                        </button>
                    </div>
                </div>
                <div class="deck-card-title">${deck.name}</div>
                <div class="deck-card-desc">${deck.description || '暂无描述'}</div>
                <div class="deck-card-stats">
                    <div class="deck-card-stat">
                        <span class="material-icons-outlined">style</span>
                        <span class="deck-card-stat-value">${deck.flashcard_count}</span>
                        <span>张闪卡</span>
                    </div>
                    <div class="deck-card-stat">
                        <span class="material-icons-outlined">schedule</span>
                        <span>${formatDate(deck.updated_at)}</span>
                    </div>
                </div>
            </div>
        `).join('');
    } catch (error) {
        console.error('加载闪卡组失败:', error);
        showToast('加载闪卡组失败', 'error');
    }
}

// 查看闪卡组详情
function viewDeck(deckId) {
    console.log('viewDeck called with id:', deckId);
    window.location.href = `flashcard-deck.html?id=${deckId}`;
}

// 编辑闪卡组
function editDeck(deckId) {
    console.log('editDeck called with id:', deckId);
    window.location.href = `flashcard-deck-create.html?id=${deckId}`;
}

// 删除闪卡组
async function deleteDeck(deckId) {
    if (!confirm('确定要删除这个闪卡组吗？组内所有闪卡也会被删除。')) {
        return;
    }

    try {
        const response = await fetch(`${FLASHCARD_API}/decks/${deckId}`, {
            method: 'DELETE'
        });

        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.detail || '删除失败');
        }

        showToast('闪卡组删除成功');
        loadDecks();
    } catch (error) {
        showToast(error.message, 'error');
    }
}

// 格式化日期
function formatDate(dateStr) {
    if (!dateStr) return '未知';
    const date = new Date(dateStr);
    const now = new Date();
    const diff = now - date;
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));

    if (days === 0) return '今天';
    if (days === 1) return '昨天';
    if (days < 7) return `${days}天前`;
    if (days < 30) return `${Math.floor(days / 7)}周前`;
    return date.toLocaleDateString('zh-CN');
}

// 显示 Toast 消息
function showToast(message, type = 'success') {
    const toast = document.getElementById('toast');
    if (!toast) return;

    const toastMessage = document.getElementById('toastMessage');
    toast.className = `toast ${type}`;
    toastMessage.textContent = message;
    toast.classList.add('show');
    setTimeout(() => toast.classList.remove('show'), 3000);
}

// 导出全局函数
window.viewDeck = viewDeck;
window.editDeck = editDeck;
window.deleteDeck = deleteDeck;
window.loadDecks = loadDecks;
