/**
 * 闪卡组详情页面脚本
 */

const API_BASE = 'http://localhost:8000/api/flashcard';

let currentDeckId = null;
let deckData = null;
let cardsData = [];

// 页面加载时初始化
document.addEventListener('DOMContentLoaded', () => {
    // 从 URL 获取闪卡组 ID
    const urlParams = new URLSearchParams(window.location.search);
    currentDeckId = urlParams.get('id');
    
    if (!currentDeckId) {
        showToast('闪卡组不存在', 'error');
        setTimeout(() => window.location.href = 'flashcard.html', 1500);
        return;
    }
    
    loadDeckData();
});

// 加载闪卡组数据
async function loadDeckData() {
    try {
        // 加载闪卡组信息
        const deckResponse = await fetch(`${API_BASE}/decks/${currentDeckId}`);
        if (!deckResponse.ok) {
            throw new Error('闪卡组不存在');
        }
        deckData = await deckResponse.json();
        
        // 更新页面标题
        document.getElementById('deckName').textContent = deckData.name;
        document.getElementById('deckTitle').textContent = deckData.name;
        document.getElementById('deckDescription').textContent = deckData.description || '暂无描述';
        document.title = `${deckData.name} - 知识库系统`;
        
        // 设置图标颜色
        if (deckData.color) {
            document.getElementById('deckIcon').style.background = `${deckData.color}20`;
            document.getElementById('deckIcon').style.color = deckData.color;
        }
        
        // 加载闪卡列表
        await loadCards();
        
        // 加载统计数据
        await loadStats();
        
    } catch (error) {
        console.error('加载闪卡组失败:', error);
        showToast('加载闪卡组失败', 'error');
        setTimeout(() => window.location.href = 'flashcard.html', 1500);
    }
}

// 加载闪卡列表
async function loadCards() {
    try {
        const response = await fetch(`${API_BASE}/cards?deck_id=${currentDeckId}`);
        const data = await response.json();
        cardsData = data.items || [];
        
        renderCards(cardsData);
        
    } catch (error) {
        console.error('加载闪卡失败:', error);
        showToast('加载闪卡失败', 'error');
    }
}

// 渲染闪卡列表
function renderCards(cards) {
    const container = document.getElementById('cardsGrid');
    const emptyState = document.getElementById('emptyCards');
    
    if (cards.length === 0) {
        container.innerHTML = '';
        emptyState.style.display = 'block';
        document.getElementById('totalCards').textContent = '0';
        return;
    }
    
    emptyState.style.display = 'none';
    document.getElementById('totalCards').textContent = cards.length;
    
    container.innerHTML = cards.map(card => `
        <div class="card-item" onclick="viewCard(${card.id})">
            <div class="card-item-content">
                <div class="card-item-label">问题</div>
                <div class="card-item-text">${escapeHtml(card.front)}</div>
            </div>
            <div class="card-item-footer">
                <div class="card-item-stats">
                    <div class="card-item-stat">
                        <span class="material-icons-outlined">repeat</span>
                        <span>${card.total_reviews || 0} 次</span>
                    </div>
                    <div class="card-item-stat">
                        <span class="material-icons-outlined">check_circle</span>
                        <span>${card.correct_reviews || 0}</span>
                    </div>
                    <div class="card-item-stat">
                        <span class="material-icons-outlined">cancel</span>
                        <span>${card.wrong_reviews || 0}</span>
                    </div>
                </div>
                <div class="card-item-actions">
                    <button class="icon-btn" onclick="event.stopPropagation(); editCard(${card.id})" title="编辑">
                        <span class="material-icons-outlined">edit</span>
                    </button>
                    <button class="icon-btn danger" onclick="event.stopPropagation(); deleteCard(${card.id})" title="删除">
                        <span class="material-icons-outlined">delete</span>
                    </button>
                </div>
            </div>
        </div>
    `).join('');
}

// 加载统计数据
async function loadStats() {
    try {
        // 获取待复习数量
        const reviewResponse = await fetch(`${API_BASE}/review/today?deck_id=${currentDeckId}`);
        if (reviewResponse.ok) {
            const reviewData = await reviewResponse.json();
            document.getElementById('dueCards').textContent = reviewData.stats.total_due || 0;
        }
        
        // 计算平均正确率
        if (cardsData.length > 0) {
            const totalReviews = cardsData.reduce((sum, c) => sum + (c.total_reviews || 0), 0);
            const correctReviews = cardsData.reduce((sum, c) => sum + (c.correct_reviews || 0), 0);
            const avgScore = totalReviews > 0 ? Math.round((correctReviews / totalReviews) * 100) : 0;
            document.getElementById('avgScore').textContent = `${avgScore}%`;
        }
        
    } catch (error) {
        console.error('加载统计数据失败:', error);
    }
}

// 搜索过滤
function filterCards() {
    const keyword = document.getElementById('searchInput').value.toLowerCase();
    
    if (!keyword) {
        renderCards(cardsData);
        return;
    }
    
    const filtered = cardsData.filter(card => 
        card.front.toLowerCase().includes(keyword) || 
        card.back.toLowerCase().includes(keyword)
    );
    
    renderCards(filtered);
}

// 开始复习
function startReview() {
    window.location.href = `flashcard-review.html?deck_id=${currentDeckId}`;
}

// 创建闪卡
function createCard() {
    window.location.href = `flashcard-create.html?deck_id=${currentDeckId}`;
}

// 查看闪卡
function viewCard(cardId) {
    // 可以跳转到闪卡详情页或弹出模态框
    editCard(cardId);
}

// 编辑闪卡
function editCard(cardId) {
    window.location.href = `flashcard-create.html?deck_id=${currentDeckId}&card_id=${cardId}`;
}

// 删除闪卡
async function deleteCard(cardId) {
    if (!confirm('确定要删除这张闪卡吗？')) {
        return;
    }
    
    try {
        const response = await fetch(`${API_BASE}/cards/${cardId}`, {
            method: 'DELETE'
        });
        
        if (response.ok) {
            showToast('删除成功', 'success');
            await loadCards();
            await loadStats();
        } else {
            throw new Error('删除失败');
        }
    } catch (error) {
        console.error('删除闪卡失败:', error);
        showToast('删除失败', 'error');
    }
}

// 编辑闪卡组
function editDeck() {
    window.location.href = `flashcard-deck-create.html?id=${currentDeckId}`;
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
