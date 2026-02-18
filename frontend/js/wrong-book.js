/**
 * 错题本页面脚本
 * 支持错题复习、手动移除等功能
 */

const API_BASE = 'http://localhost:8000/api/flashcard';

// 状态变量
let wrongCards = [];
let reviewCards = [];
let currentIndex = 0;
let sessionStats = {
    total: 0,
    completed: 0,
    correct: 0,
    fuzzy: 0,
    forgot: 0,
    removed: 0,
    startTime: null,
    history: []
};

// 页面加载时初始化
document.addEventListener('DOMContentLoaded', async () => {
    console.log('Wrong-book.js: DOMContentLoaded');
    
    // 确保 marked 已加载
    if (typeof marked !== 'undefined' && typeof initMarked === 'function') {
        try {
            initMarked();
            console.log('Wrong-book.js: initMarked completed');
        } catch (e) {
            console.warn('Wrong-book.js: initMarked failed', e);
        }
    }
    
    try {
        console.log('Wrong-book.js: Loading wrong book...');
        await loadWrongBook();
        console.log('Wrong-book.js: Wrong book loaded:', wrongCards.length);
    } catch (error) {
        console.error('Wrong-book.js: 初始化失败:', error);
    }
    
    console.log('Wrong-book.js: Showing wrong book UI');
    showWrongBookUI();
});

// 加载错题本
async function loadWrongBook() {
    try {
        const response = await fetch(`${API_BASE}/wrong-book`, {
            headers: {
                'Cache-Control': 'no-cache',
                'Pragma': 'no-cache'
            }
        });
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        const data = await response.json();
        wrongCards = data.cards || [];
        return data;
    } catch (error) {
        console.error('加载错题本失败:', error);
        wrongCards = [];
        throw error;
    }
}

// 显示错题本界面
function showWrongBookUI() {
    const container = document.getElementById('wrongBookContent');
    
    if (wrongCards.length === 0) {
        container.innerHTML = `
            <div class="empty-wrong-book">
                <div class="empty-icon">
                    <span class="material-icons-outlined">check_circle</span>
                </div>
                <h2 class="empty-title">太棒了！错题本为空</h2>
                <p class="empty-desc">你目前没有需要复习的错题，继续保持！</p>
                <div class="empty-actions">
                    <a href="flashcard-today.html" class="btn btn-primary">
                        <span class="material-icons-outlined">today</span>
                        今日复习
                    </a>
                    <a href="flashcard-review.html" class="btn btn-secondary">
                        <span class="material-icons-outlined">play_arrow</span>
                        主动复习
                    </a>
                </div>
            </div>
        `;
        return;
    }
    
    // 按闪卡组分组
    const deckGroups = {};
    wrongCards.forEach(card => {
        if (!deckGroups[card.deck_id]) {
            deckGroups[card.deck_id] = {
                deck_id: card.deck_id,
                cards: []
            };
        }
        deckGroups[card.deck_id].cards.push(card);
    });
    
    container.innerHTML = `
        <div class="wrong-book-container">
            <div class="wrong-book-header">
                <div class="header-info">
                    <h1 class="page-title">
                        <span class="material-icons-outlined">error_outline</span>
                        错题本
                    </h1>
                    <p class="page-desc">共 <strong>${wrongCards.length}</strong> 张错题需要复习</p>
                </div>
                <div class="header-actions">
                    <button class="btn btn-primary" onclick="startWrongBookReview()">
                        <span class="material-icons-outlined">play_arrow</span>
                        开始复习
                    </button>
                </div>
            </div>
            
            <div class="wrong-book-stats">
                <div class="stat-card">
                    <div class="stat-icon wrong">
                        <span class="material-icons-outlined">error</span>
                    </div>
                    <div class="stat-info">
                        <div class="stat-value">${wrongCards.length}</div>
                        <div class="stat-label">错题总数</div>
                    </div>
                </div>
                <div class="stat-card">
                    <div class="stat-icon review">
                        <span class="material-icons-outlined">repeat</span>
                    </div>
                    <div class="stat-info">
                        <div class="stat-value">${wrongCards.reduce((sum, c) => sum + c.wrong_count, 0)}</div>
                        <div class="stat-label">累计忘记次数</div>
                    </div>
                </div>
            </div>
            
            <div class="wrong-book-list">
                <div class="list-header">
                    <h3 class="list-title">
                        <span class="material-icons-outlined">style</span>
                        错题列表
                    </h3>
                    <div class="list-actions">
                        <button class="btn btn-sm btn-secondary" id="selectAllBtn" onclick="toggleSelectAll()" style="display: none;">
                            <span class="material-icons-outlined">checklist</span>
                            全选
                        </button>
                        <button class="btn btn-sm btn-danger" id="deleteSelectedBtn" onclick="deleteSelectedCards()" style="display: none;">
                            <span class="material-icons-outlined">delete</span>
                            删除选中
                        </button>
                    </div>
                    <div class="list-tip">
                        <span class="material-icons-outlined">info</span>
                        连续答对 3 次将自动移出错题本
                    </div>
                </div>
                
                <div class="wrong-cards-grid">
                    ${wrongCards.map(card => `
                        <div class="wrong-card-item" data-card-id="${card.id}">
                            <div class="wrong-card-header">
                                <span class="wrong-card-badge">
                                    <span class="material-icons-outlined">error</span>
                                    忘记 ${card.wrong_count} 次
                                </span>
                                <div class="wrong-card-progress">
                                    <span class="progress-label">连续答对</span>
                                    <div class="progress-dots">
                                        ${[0, 1, 2].map(i => `
                                            <span class="progress-dot ${i < card.consecutive_correct ? 'filled' : ''}"></span>
                                        `).join('')}
                                    </div>
                                    <span class="progress-count">${card.consecutive_correct}/3</span>
                                </div>
                                <button class="btn btn-sm btn-danger wrong-card-remove-btn" onclick="enterSelectMode(${card.id})">
                                    <span class="material-icons-outlined">delete</span>
                                </button>
                            </div>
                            <div class="wrong-card-content flip-card" onclick="flipCard(this)">
                                <div class="flip-card-inner">
                                    <div class="flip-card-front">
                                        <div class="markdown-body">${escapeHtml(card.front.substring(0, 100))}${card.front.length > 100 ? '...' : ''}</div>
                                    </div>
                                    <div class="flip-card-back">
                                        <div class="markdown-body">${escapeHtml(card.back.substring(0, 100))}${card.back.length > 100 ? '...' : ''}</div>
                                    </div>
                                </div>
                            </div>
                            <div class="wrong-card-checkbox" style="display: none;">
                                <input type="checkbox" id="card-${card.id}" onchange="updateSelectButtons()">
                                <label for="card-${card.id}"></label>
                            </div>
                        </div>
                    `).join('')}
                </div>
            </div>
        </div>
    `;
}

// 开始错题本复习
async function startWrongBookReview() {
    if (wrongCards.length === 0) {
        showToast('错题本为空', 'error');
        return;
    }
    
    reviewCards = [...wrongCards];
    shuffleArray(reviewCards);
    
    // 重置统计
    sessionStats = {
        total: reviewCards.length,
        completed: 0,
        correct: 0,
        fuzzy: 0,
        forgot: 0,
        removed: 0,
        startTime: new Date(),
        history: []
    };
    currentIndex = 0;
    
    showReviewUI();
    displayCard();
}

// 显示复习界面
function showReviewUI() {
    const container = document.getElementById('wrongBookContent');
    
    container.innerHTML = `
        <div class="review-container">
            <div class="review-header">
                <div class="review-header-left">
                    <div class="review-deck-info">
                        <span class="material-icons-outlined">error_outline</span>
                        <span>错题本复习</span>
                    </div>
                    <div class="review-progress">
                        <div class="progress-bar-container">
                            <div class="progress-bar" id="progressBar" style="width: 0%"></div>
                        </div>
                        <span class="progress-text" id="progressText">0 / ${sessionStats.total}</span>
                    </div>
                </div>
                <div class="review-stats">
                    <div class="stat-item remember">
                        <span class="material-icons-outlined">check_circle</span>
                        <span class="stat-value" id="correctCount">0</span>
                    </div>
                    <div class="stat-item fuzzy">
                        <span class="material-icons-outlined">help</span>
                        <span class="stat-value" id="fuzzyCount">0</span>
                    </div>
                    <div class="stat-item forgot">
                        <span class="material-icons-outlined">cancel</span>
                        <span class="stat-value" id="forgotCount">0</span>
                    </div>
                    <div class="stat-item removed">
                        <span class="material-icons-outlined">delete_sweep</span>
                        <span class="stat-value" id="removedCount">0</span>
                    </div>
                </div>
            </div>
            
            <div class="review-tip">
                <span class="material-icons-outlined">info</span>
                连续答对 3 次将自动移出错题本
            </div>

            <div class="cards-display" id="cardsDisplay">
                <div class="card-slot" id="leftSlot">
                    <span class="card-slot-label">已复习</span>
                    <div class="review-card" id="leftCard">
                        <div class="review-card-face review-card-back">
                            <div class="card-header">
                                <span class="card-number" id="leftCardNumber">-</span>
                            </div>
                            <div class="card-content">
                                <div class="markdown-body" id="leftCardContent">-</div>
                            </div>
                            <span class="card-label">答案</span>
                        </div>
                    </div>
                </div>

                <div class="card-slot" id="rightSlot">
                    <span class="card-slot-label">当前</span>
                    <div class="review-card" id="rightCard">
                        <div class="review-card-face review-card-front">
                            <div class="card-header">
                                <span class="card-number" id="rightCardNumber">-</span>
                                <span class="card-wrong-info" id="rightCardWrongInfo"></span>
                            </div>
                            <div class="card-content">
                                <div class="markdown-body" id="rightCardContent">-</div>
                            </div>
                            <span class="card-label">问题</span>
                        </div>
                        <div class="review-card-face review-card-back">
                            <div class="card-header">
                                <span class="card-number" id="rightCardNumberBack">-</span>
                            </div>
                            <div class="card-content">
                                <div class="markdown-body" id="rightCardBackContent">-</div>
                            </div>
                            <span class="card-label">答案</span>
                        </div>
                    </div>
                </div>
            </div>

            <div class="action-area" id="actionArea">
                <button class="action-btn forgot" onclick="submitAnswer(0)">
                    <span class="material-icons-outlined">cancel</span>
                    <span class="action-btn-text">忘记</span>
                </button>
                <button class="action-btn fuzzy" onclick="submitAnswer(1)">
                    <span class="material-icons-outlined">help</span>
                    <span class="action-btn-text">模糊</span>
                </button>
                <button class="action-btn remember" onclick="submitAnswer(2)">
                    <span class="material-icons-outlined">check_circle</span>
                    <span class="action-btn-text">记得</span>
                </button>
            </div>
            
            <div class="review-exit">
                <button class="btn btn-secondary btn-sm" onclick="exitReview()">
                    <span class="material-icons-outlined">exit_to_app</span>
                    退出复习
                </button>
            </div>
        </div>
    `;
}

// 显示闪卡
function displayCard() {
    if (currentIndex >= reviewCards.length) {
        showCompleteState();
        return;
    }

    const currentCard = reviewCards[currentIndex];
    
    document.getElementById('rightCardNumber').textContent = `#${currentIndex + 1}`;
    document.getElementById('rightCardContent').innerHTML = safeRenderMarkdown(currentCard.front);
    document.getElementById('rightCardNumberBack').textContent = `#${currentIndex + 1}`;
    document.getElementById('rightCardBackContent').innerHTML = safeRenderMarkdown(currentCard.back);
    
    // 显示错题信息
    document.getElementById('rightCardWrongInfo').innerHTML = `
        <span class="wrong-badge">忘记 ${currentCard.wrong_count} 次</span>
        <span class="consecutive-badge">连续答对 ${currentCard.consecutive_correct}/3</span>
    `;
    
    document.getElementById('rightCard').classList.remove('flipped');
    document.querySelectorAll('.action-btn').forEach(btn => btn.disabled = false);
    
    updateProgress();
}

// 提交答案
async function submitAnswer(quality) {
    if (currentIndex >= reviewCards.length) return;
    
    const currentCard = reviewCards[currentIndex];
    document.querySelectorAll('.action-btn').forEach(btn => btn.disabled = true);
    
    sessionStats.completed++;
    if (quality === 0) sessionStats.forgot++;
    else if (quality === 1) sessionStats.fuzzy++;
    else sessionStats.correct++;
    
    sessionStats.history.push({
        cardId: currentCard.id,
        front: currentCard.front,
        quality: quality,
        timestamp: new Date()
    });
    
    updateStats();
    
    const rightCard = document.getElementById('rightCard');
    rightCard.classList.add('flipped');
    
    await sleep(200);
    
    try {
        const response = await fetch(`${API_BASE}/review/${currentCard.id}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ quality })
        });
        
        if (response.ok) {
            const result = await response.json();
            
            // 检查是否从错题本移除
            if (result.in_wrong_book === 0 && currentCard.in_wrong_book === 1) {
                sessionStats.removed++;
                showToast('已从错题本移除！', 'success');
            }
            
            // 更新本地数据
            currentCard.in_wrong_book = result.in_wrong_book;
            currentCard.consecutive_correct = result.consecutive_correct;
        }
    } catch (error) {
        console.error('提交复习结果失败:', error);
    }
    
    await sleep(300);
    await animateCardMove();
    
    currentIndex++;
    setTimeout(() => displayCard(), 150);
}

// 卡片移动动画
async function animateCardMove() {
    const leftCard = document.getElementById('leftCard');
    const rightCard = document.getElementById('rightCard');
    const currentCard = reviewCards[currentIndex];
    
    // 设置左侧卡片内容（显示当前卡片的答案）
    document.getElementById('leftCardNumber').textContent = `#${currentIndex + 1}`;
    document.getElementById('leftCardContent').innerHTML = safeRenderMarkdown(currentCard.back);
    
    // 左侧卡片始终可见（CSS 已设置 opacity: 1 !important）
    
    // 隐藏右侧卡片并移动
    rightCard.style.opacity = '0';
    rightCard.style.transform = 'translateX(-100%) rotateY(180deg)';
    
    await sleep(300);
    
    // 重置右侧卡片位置（准备显示下一张）
    rightCard.style.transition = 'none';
    rightCard.style.transform = 'translateX(0) rotateY(0)';
    rightCard.style.opacity = '1';
    rightCard.offsetHeight; // 强制重绘
    rightCard.style.transition = '';
}

// 更新进度
function updateProgress() {
    const percentage = sessionStats.total > 0 ? (sessionStats.completed / sessionStats.total) * 100 : 0;
    document.getElementById('progressBar').style.width = `${percentage}%`;
    document.getElementById('progressText').textContent = `${sessionStats.completed} / ${sessionStats.total}`;
}

// 更新统计
function updateStats() {
    document.getElementById('correctCount').textContent = sessionStats.correct;
    document.getElementById('fuzzyCount').textContent = sessionStats.fuzzy;
    document.getElementById('forgotCount').textContent = sessionStats.forgot;
    document.getElementById('removedCount').textContent = sessionStats.removed;
}

// 退出复习
function exitReview() {
    loadWrongBook().then(() => {
        showWrongBookUI();
    });
}

// 显示完成状态
function showCompleteState() {
    const container = document.getElementById('wrongBookContent');
    
    const accuracy = sessionStats.completed > 0 
        ? Math.round((sessionStats.correct / sessionStats.completed) * 100) 
        : 0;
    
    container.innerHTML = `
        <div class="review-complete">
            <div class="complete-icon">
                <span class="material-icons-outlined">celebration</span>
            </div>
            <h2 class="complete-title">错题复习完成！</h2>
            <p class="complete-desc">你已完成本次错题复习</p>
            
            <div class="complete-stats">
                <div class="complete-stat">
                    <div class="complete-stat-value">${sessionStats.total}</div>
                    <div class="complete-stat-label">总错题数</div>
                </div>
                <div class="complete-stat">
                    <div class="complete-stat-value" style="color: var(--success-color);">${sessionStats.correct}</div>
                    <div class="complete-stat-label">记得</div>
                </div>
                <div class="complete-stat">
                    <div class="complete-stat-value" style="color: var(--warning-color);">${sessionStats.fuzzy}</div>
                    <div class="complete-stat-label">模糊</div>
                </div>
                <div class="complete-stat">
                    <div class="complete-stat-value" style="color: var(--danger-color);">${sessionStats.forgot}</div>
                    <div class="complete-stat-label">忘记</div>
                </div>
                <div class="complete-stat">
                    <div class="complete-stat-value" style="color: var(--primary-color);">${sessionStats.removed}</div>
                    <div class="complete-stat-label">已移除</div>
                </div>
                <div class="complete-stat">
                    <div class="complete-stat-value">${accuracy}%</div>
                    <div class="complete-stat-label">正确率</div>
                </div>
            </div>
            
            <div class="complete-actions">
                <button class="btn btn-secondary" onclick="exitReview()">
                    <span class="material-icons-outlined">arrow_back</span>
                    返回错题本
                </button>
                <button class="btn btn-primary" onclick="startWrongBookReview()">
                    <span class="material-icons-outlined">refresh</span>
                    再复习一次
                </button>
            </div>
        </div>
    `;
}

// 翻转闪卡
function flipCard(element) {
    element.classList.toggle('flipped');
}

// 选择模式状态
let selectMode = false;
let selectedCards = new Set();

// 进入选择模式
function enterSelectMode(cardId) {
    selectMode = true;
    selectedCards.add(cardId);
    
    // 显示复选框
    document.querySelectorAll('.wrong-card-checkbox').forEach(cb => {
        cb.style.display = 'flex';
    });
    
    // 显示操作按钮
    document.getElementById('selectAllBtn').style.display = 'inline-flex';
    document.getElementById('deleteSelectedBtn').style.display = 'inline-flex';
    
    // 选中当前卡片
    const checkbox = document.getElementById(`card-${cardId}`);
    if (checkbox) {
        checkbox.checked = true;
    }
    
    // 高亮选中的卡片
    updateSelectedCards();
}

// 更新选中的卡片
function updateSelectedCards() {
    document.querySelectorAll('.wrong-card-item').forEach(item => {
        const cardId = parseInt(item.dataset.cardId);
        const checkbox = item.querySelector('input[type="checkbox"]');
        if (checkbox && checkbox.checked) {
            item.classList.add('selected');
            selectedCards.add(cardId);
        } else {
            item.classList.remove('selected');
            selectedCards.delete(cardId);
        }
    });
    updateSelectButtons();
}

// 更新按钮状态
function updateSelectButtons() {
    updateSelectedCards();
    const deleteBtn = document.getElementById('deleteSelectedBtn');
    if (deleteBtn) {
        deleteBtn.disabled = selectedCards.size === 0;
    }
}

// 全选/取消全选
function toggleSelectAll() {
    const checkboxes = document.querySelectorAll('.wrong-card-checkbox input[type="checkbox"]');
    const allChecked = Array.from(checkboxes).every(cb => cb.checked);
    
    checkboxes.forEach(cb => {
        cb.checked = !allChecked;
    });
    
    updateSelectedCards();
    
    // 更新按钮文字
    const selectAllBtn = document.getElementById('selectAllBtn');
    if (selectAllBtn) {
        selectAllBtn.innerHTML = allChecked 
            ? '<span class="material-icons-outlined">checklist</span>全选'
            : '<span class="material-icons-outlined">checklist</span>取消全选';
    }
}

// 删除选中的卡片
async function deleteSelectedCards() {
    if (selectedCards.size === 0) {
        showToast('请先选择要删除的闪卡', 'error');
        return;
    }
    
    if (!confirm(`确定要从错题本中移除 ${selectedCards.size} 张闪卡吗？`)) {
        return;
    }
    
    let successCount = 0;
    for (const cardId of selectedCards) {
        try {
            const response = await fetch(`${API_BASE}/wrong-book/${cardId}/remove`, {
                method: 'POST'
            });
            if (response.ok) {
                successCount++;
            }
        } catch (error) {
            console.error('移除失败:', cardId, error);
        }
    }
    
    if (successCount > 0) {
        showToast(`已移除 ${successCount} 张闪卡`, 'success');
    }
    
    // 退出选择模式并刷新
    exitSelectMode();
    await loadWrongBook();
    showWrongBookUI();
}

// 退出选择模式
function exitSelectMode() {
    selectMode = false;
    selectedCards.clear();
    
    // 隐藏复选框
    document.querySelectorAll('.wrong-card-checkbox').forEach(cb => {
        cb.style.display = 'none';
        const checkbox = cb.querySelector('input[type="checkbox"]');
        if (checkbox) checkbox.checked = false;
    });
    
    // 隐藏操作按钮
    const selectAllBtn = document.getElementById('selectAllBtn');
    const deleteSelectedBtn = document.getElementById('deleteSelectedBtn');
    if (selectAllBtn) {
        selectAllBtn.style.display = 'none';
        selectAllBtn.innerHTML = '<span class="material-icons-outlined">checklist</span>全选';
    }
    if (deleteSelectedBtn) {
        deleteSelectedBtn.style.display = 'none';
    }
    
    // 移除选中状态
    document.querySelectorAll('.wrong-card-item').forEach(item => {
        item.classList.remove('selected');
    });
}

// 确认移除闪卡
function confirmRemoveCard(cardId) {
    const card = wrongCards.find(c => c.id === cardId);
    if (!card) return;
    
    if (confirm(`确定要将此闪卡从错题本中移除吗？\n\n问题: ${card.front.substring(0, 50)}...`)) {
        removeCard(cardId);
    }
}

// 移除闪卡
async function removeCard(cardId) {
    try {
        const response = await fetch(`${API_BASE}/wrong-book/${cardId}/remove`, {
            method: 'POST'
        });
        
        if (response.ok) {
            showToast('已从错题本移除', 'success');
            await loadWrongBook();
            showWrongBookUI();
        } else {
            throw new Error('移除失败');
        }
    } catch (error) {
        console.error('移除闪卡失败:', error);
        showToast('移除失败，请重试', 'error');
    }
}

// 工具函数
function shuffleArray(array) {
    for (let i = array.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [array[i], array[j]] = [array[j], array[i]];
    }
    return array;
}

function safeRenderMarkdown(text) {
    if (!text) return '';
    try {
        if (typeof renderMarkdown === 'function') {
            return renderMarkdown(text);
        } else if (typeof marked !== 'undefined') {
            return marked.parse(text);
        }
        return text.replace(/\n/g, '<br>');
    } catch (error) {
        return text.replace(/\n/g, '<br>');
    }
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

function showToast(message, type = 'success') {
    const toast = document.getElementById('toast');
    if (!toast) { alert(message); return; }
    const toastMessage = document.getElementById('toastMessage');
    toast.className = `toast ${type}`;
    toastMessage.textContent = message;
    toast.classList.add('show');
    setTimeout(() => toast.classList.remove('show'), 3000);
}

// 暴露全局函数供 HTML onclick 使用
window.flipCard = flipCard;
window.enterSelectMode = enterSelectMode;
window.toggleSelectAll = toggleSelectAll;
window.deleteSelectedCards = deleteSelectedCards;
window.updateSelectButtons = updateSelectButtons;
window.confirmRemoveCard = confirmRemoveCard;
window.startWrongBookReview = startWrongBookReview;
window.handleRemember = handleRemember;
window.handleForgot = handleForgot;
