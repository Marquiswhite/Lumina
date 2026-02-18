/**
 * 主动复习页面脚本 - 增强版
 * 支持多闪卡组选择、部分闪卡选择
 */

const API_BASE = 'http://localhost:8000/api/flashcard';

// 状态变量
let allDecks = [];
let deckCards = {}; // 存储每个闪卡组的闪卡
let selectedDecks = new Set(); // 选中的闪卡组
let selectedCards = new Set(); // 选中的闪卡ID
let reviewMode = 'sequential';
let reviewCards = [];
let currentIndex = 0;
let sessionStats = {
    total: 0,
    completed: 0,
    correct: 0,
    fuzzy: 0,
    forgot: 0,
    startTime: null,
    history: []
};

// 页面加载时初始化
document.addEventListener('DOMContentLoaded', async () => {
    console.log('Practice.js: DOMContentLoaded');
    
    // 确保 marked 已加载
    if (typeof marked !== 'undefined' && typeof initMarked === 'function') {
        try {
            initMarked();
            console.log('Practice.js: initMarked completed');
        } catch (e) {
            console.warn('Practice.js: initMarked failed', e);
        }
    }
    
    try {
        console.log('Practice.js: Loading decks...');
        await loadDecks();
        console.log('Practice.js: Decks loaded:', allDecks.length);
    } catch (error) {
        console.error('Practice.js: 初始化失败:', error);
    }
    
    console.log('Practice.js: Showing select UI');
    showSelectUI();
});

// 加载闪卡组列表
async function loadDecks() {
    try {
        const response = await fetch(`${API_BASE}/decks`);
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        const data = await response.json();
        allDecks = data.items || [];
    } catch (error) {
        console.error('加载闪卡组失败:', error);
        allDecks = [];
    }
}

// 加载闪卡组的闪卡
async function loadDeckCards(deckId) {
    if (deckCards[deckId]) return deckCards[deckId];
    
    try {
        const response = await fetch(`${API_BASE}/cards?deck_id=${deckId}`);
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        const data = await response.json();
        deckCards[deckId] = data.items || [];
        return deckCards[deckId];
    } catch (error) {
        console.error('加载闪卡失败:', error);
        deckCards[deckId] = [];
        return [];
    }
}

// 显示选择界面
function showSelectUI() {
    const container = document.getElementById('reviewContent');
    
    if (allDecks.length === 0) {
        container.innerHTML = `
            <div class="empty-review">
                <div class="empty-review-icon">
                    <span class="material-icons-outlined">folder_open</span>
                </div>
                <div class="empty-review-title">暂无闪卡组</div>
                <div class="empty-review-desc">请先创建闪卡组和闪卡</div>
                <a href="flashcard-deck-create.html" class="btn btn-primary">
                    <span class="material-icons-outlined">create_new_folder</span>
                    创建闪卡组
                </a>
            </div>
        `;
        return;
    }
    
    container.innerHTML = `
        <div class="review-select">
            <div class="select-header">
                <h1 class="select-title">主动复习</h1>
                <p class="select-desc">选择闪卡组和闪卡开始复习，支持多选</p>
            </div>
            
            <div class="select-section">
                <div class="select-section-header">
                    <h3 class="select-section-title">
                        <span class="material-icons-outlined">folder</span>
                        选择闪卡组
                    </h3>
                    <div class="select-actions-bar">
                        <button class="btn btn-sm btn-secondary" onclick="selectAllDecks()">
                            <span class="material-icons-outlined">select_all</span>
                            全选
                        </button>
                        <button class="btn btn-sm btn-secondary" onclick="clearAllDecks()">
                            <span class="material-icons-outlined">deselect</span>
                            清空
                        </button>
                    </div>
                </div>
                <div class="deck-select-grid" id="deckSelectGrid">
                    ${allDecks.map(deck => `
                        <div class="deck-select-card ${selectedDecks.has(deck.id) ? 'selected' : ''}" 
                             data-deck-id="${deck.id}">
                            <div class="deck-select-checkbox" onclick="toggleDeck(${deck.id}, event)">
                                <span class="material-icons-outlined">${selectedDecks.has(deck.id) ? 'check_box' : 'check_box_outline_blank'}</span>
                            </div>
                            <div class="deck-select-icon" style="background: ${deck.color}20; color: ${deck.color};">
                                <span class="material-icons-outlined">folder</span>
                            </div>
                            <div class="deck-select-info" onclick="toggleDeck(${deck.id}, event)">
                                <div class="deck-select-name">${deck.name}</div>
                                <div class="deck-select-count">${deck.flashcard_count} 张闪卡</div>
                            </div>
                            <button class="deck-select-expand" onclick="expandDeck(${deck.id}, event)" title="展开选择闪卡">
                                <span class="material-icons-outlined">expand_more</span>
                            </button>
                        </div>
                        <div class="deck-cards-panel" id="deckCards-${deck.id}" style="display: none;">
                            <div class="deck-cards-header">
                                <span>选择要复习的闪卡</span>
                                <div>
                                    <button class="btn btn-sm btn-text" onclick="selectAllCardsInDeck(${deck.id})">全选</button>
                                    <button class="btn btn-sm btn-text" onclick="clearCardsInDeck(${deck.id})">清空</button>
                                </div>
                            </div>
                            <div class="deck-cards-list" id="deckCardsList-${deck.id}">
                                <div class="loading-cards">加载中...</div>
                            </div>
                        </div>
                    `).join('')}
                </div>
            </div>
            
            <!-- 已选择的闪卡统计 -->
            <div class="selected-summary" id="selectedSummary" style="display: none;">
                <div class="summary-icon">
                    <span class="material-icons-outlined">style</span>
                </div>
                <div class="summary-info">
                    <div class="summary-title">已选择 <span id="selectedCount">0</span> 张闪卡</div>
                    <div class="summary-detail" id="selectedDetail"></div>
                </div>
            </div>
            
            <div class="select-section">
                <h3 class="select-section-title">
                    <span class="material-icons-outlined">settings</span>
                    复习模式
                </h3>
                <div class="mode-select">
                    <div class="mode-option ${reviewMode === 'sequential' ? 'selected' : ''}" onclick="selectMode('sequential')">
                        <span class="material-icons-outlined">format_list_numbered</span>
                        <div class="mode-info">
                            <div class="mode-name">顺序复习</div>
                            <div class="mode-desc">按创建顺序依次复习</div>
                        </div>
                    </div>
                    <div class="mode-option ${reviewMode === 'random' ? 'selected' : ''}" onclick="selectMode('random')">
                        <span class="material-icons-outlined">shuffle</span>
                        <div class="mode-info">
                            <div class="mode-name">随机复习</div>
                            <div class="mode-desc">随机打乱顺序复习</div>
                        </div>
                    </div>
                </div>
            </div>
            
            <div class="select-actions">
                <a href="flashcard.html" class="btn btn-secondary">
                    <span class="material-icons-outlined">arrow_back</span>
                    返回
                </a>
                <button class="btn btn-primary" onclick="startReview()" id="startBtn" disabled>
                    <span class="material-icons-outlined">play_arrow</span>
                    开始复习
                </button>
            </div>
        </div>
    `;
    
    updateSelectedSummary();
}

// 切换闪卡组选择
async function toggleDeck(deckId, event) {
    if (event) event.stopPropagation();
    
    if (selectedDecks.has(deckId)) {
        selectedDecks.delete(deckId);
        // 移除该闪卡组的所有闪卡
        const cards = deckCards[deckId] || [];
        cards.forEach(card => selectedCards.delete(card.id));
    } else {
        selectedDecks.add(deckId);
        // 加载并选中该闪卡组的所有闪卡
        const cards = await loadDeckCards(deckId);
        cards.forEach(card => selectedCards.add(card.id));
    }
    
    updateDeckUI(deckId);
    updateCardsListUI(deckId);
    updateSelectedSummary();
}
// 更新闪卡组UI
function updateDeckUI(deckId) {
    const card = document.querySelector(`.deck-select-card[data-deck-id="${deckId}"]`);
    if (card) {
        card.classList.toggle('selected', selectedDecks.has(deckId));
        const checkbox = card.querySelector('.deck-select-checkbox .material-icons-outlined');
        if (checkbox) {
            checkbox.textContent = selectedDecks.has(deckId) ? 'check_box' : 'check_box_outline_blank';
        }
    }
}

// 更新闪卡列表UI（如果已展开）
function updateCardsListUI(deckId) {
    const listContainer = document.getElementById(`deckCardsList-${deckId}`);
    if (!listContainer) return;
    
    const cards = deckCards[deckId] || [];
    if (cards.length === 0) return;
    
    cards.forEach(card => {
        const item = listContainer.querySelector(`.card-select-item[data-card-id="${card.id}"]`);
        if (item) {
            const isSelected = selectedCards.has(card.id);
            item.classList.toggle("selected", isSelected);
            const icon = item.querySelector(".card-check");
            if (icon) {
                icon.textContent = isSelected ? "check_circle" : "radio_button_unchecked";
            }
        }
    });
}

// 展开闪卡组显示闪卡列表
async function expandDeck(deckId, event) {
    if (event) event.stopPropagation();
    
    const panel = document.getElementById(`deckCards-${deckId}`);
    const btn = event.currentTarget;
    const icon = btn.querySelector('.material-icons-outlined');
    
    if (panel.style.display === 'none') {
        panel.style.display = 'block';
        icon.textContent = 'expand_less';
        
        // 加载闪卡列表
        const cards = await loadDeckCards(deckId);
        const listContainer = document.getElementById(`deckCardsList-${deckId}`);
        
        if (cards.length === 0) {
            listContainer.innerHTML = '<div class="no-cards">该闪卡组暂无闪卡</div>';
        } else {
            listContainer.innerHTML = cards.map(card => `
                <div class="card-select-item ${selectedCards.has(card.id) ? 'selected' : ''}" 
                     data-card-id="${card.id}"
                     onclick="toggleCard(${card.id}, ${deckId})">
                    <span class="material-icons-outlined card-check">
                        ${selectedCards.has(card.id) ? 'check_circle' : 'radio_button_unchecked'}
                    </span>
                    <span class="card-front">${card.front.substring(0, 50)}${card.front.length > 50 ? '...' : ''}</span>
                </div>
            `).join('');
        }
    } else {
        panel.style.display = 'none';
        icon.textContent = 'expand_more';
    }
}

// 切换单张闪卡选择
function toggleCard(cardId, deckId) {
    if (selectedCards.has(cardId)) {
        selectedCards.delete(cardId);
    } else {
        selectedCards.add(cardId);
    }
    
    // 更新UI
    const item = document.querySelector(`.card-select-item[data-card-id="${cardId}"]`);
    if (item) {
        item.classList.toggle('selected', selectedCards.has(cardId));
        const icon = item.querySelector('.card-check');
        if (icon) {
            icon.textContent = selectedCards.has(cardId) ? 'check_circle' : 'radio_button_unchecked';
        }
    }
    
    // 检查是否全选了该闪卡组
    const cards = deckCards[deckId] || [];
    const allSelected = cards.every(c => selectedCards.has(c.id));
    
    if (allSelected && cards.length > 0) {
        selectedDecks.add(deckId);
    } else {
        selectedDecks.delete(deckId);
    }
    
    updateDeckUI(deckId);
    updateCardsListUI(deckId);
    updateSelectedSummary();
}

// 全选某个闪卡组的闪卡
async function selectAllCardsInDeck(deckId) {
    const cards = await loadDeckCards(deckId);
    cards.forEach(card => selectedCards.add(card.id));
    selectedDecks.add(deckId);
    
    // 更新UI
    document.querySelectorAll(`#deckCardsList-${deckId} .card-select-item`).forEach(item => {
        item.classList.add('selected');
        const icon = item.querySelector('.card-check');
        if (icon) icon.textContent = 'check_circle';
    });
    
    updateDeckUI(deckId);
    updateCardsListUI(deckId);
    updateSelectedSummary();
}

// 清空某个闪卡组的闪卡选择
function clearCardsInDeck(deckId) {
    const cards = deckCards[deckId] || [];
    cards.forEach(card => selectedCards.delete(card.id));
    selectedDecks.delete(deckId);
    
    // 更新UI
    document.querySelectorAll(`#deckCardsList-${deckId} .card-select-item`).forEach(item => {
        item.classList.remove('selected');
        const icon = item.querySelector('.card-check');
        if (icon) icon.textContent = 'radio_button_unchecked';
    });
    
    updateDeckUI(deckId);
    updateCardsListUI(deckId);
    updateSelectedSummary();
}

// 全选所有闪卡组
async function selectAllDecks() {
    for (const deck of allDecks) {
        selectedDecks.add(deck.id);
        const cards = await loadDeckCards(deck.id);
        cards.forEach(card => selectedCards.add(card.id));
        updateDeckUI(deck.id);
    }
    updateSelectedSummary();
}

// 清空所有选择
function clearAllDecks() {
    selectedDecks.clear();
    selectedCards.clear();
    
    allDecks.forEach(deck => updateDeckUI(deck.id));
    updateSelectedSummary();
}

// 更新已选择统计
function updateSelectedSummary() {
    const summary = document.getElementById('selectedSummary');
    const countEl = document.getElementById('selectedCount');
    const detailEl = document.getElementById('selectedDetail');
    const startBtn = document.getElementById('startBtn');
    
    if (selectedCards.size > 0) {
        summary.style.display = 'flex';
        countEl.textContent = selectedCards.size;
        
        // 统计每个闪卡组选中的数量
        const deckCounts = {};
        allDecks.forEach(deck => {
            const cards = deckCards[deck.id] || [];
            const selected = cards.filter(c => selectedCards.has(c.id)).length;
            if (selected > 0) {
                deckCounts[deck.name] = selected;
            }
        });
        
        detailEl.textContent = Object.entries(deckCounts)
            .map(([name, count]) => `${name}: ${count}张`)
            .join(' | ');
        
        startBtn.disabled = false;
    } else {
        summary.style.display = 'none';
        startBtn.disabled = true;
    }
}

// 选择复习模式
function selectMode(mode) {
    reviewMode = mode;
    document.querySelectorAll('.mode-option').forEach(opt => opt.classList.remove('selected'));
    event.currentTarget.classList.add('selected');
}

// 开始复习
async function startReview() {
    if (selectedCards.size === 0) {
        showToast('请选择要复习的闪卡', 'error');
        return;
    }
    
    // 收集所有选中的闪卡
    reviewCards = [];
    for (const deckId of selectedDecks) {
        const cards = deckCards[deckId] || [];
        cards.forEach(card => {
            if (selectedCards.has(card.id)) {
                reviewCards.push(card);
            }
        });
    }
    
    // 如果有部分选择的闪卡组，也要包含其中的闪卡
    for (const cardId of selectedCards) {
        if (!reviewCards.find(c => c.id === cardId)) {
            // 找到这张卡
            for (const deckId in deckCards) {
                const card = deckCards[deckId].find(c => c.id === cardId);
                if (card) {
                    reviewCards.push(card);
                    break;
                }
            }
        }
    }
    
    if (reviewCards.length === 0) {
        showToast('没有可复习的闪卡', 'error');
        return;
    }
    
    // 根据模式排序
    if (reviewMode === 'random') {
        shuffleArray(reviewCards);
    }
    
    // 重置统计
    sessionStats = {
        total: reviewCards.length,
        completed: 0,
        correct: 0,
        fuzzy: 0,
        forgot: 0,
        startTime: new Date(),
        history: []
    };
    currentIndex = 0;
    
    showReviewUI();
    displayCards();
}

// 数组随机排序
function shuffleArray(array) {
    for (let i = array.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [array[i], array[j]] = [array[j], array[i]];
    }
    return array;
}

// 显示复习界面
function showReviewUI() {
    const modeText = reviewMode === 'random' ? '随机模式' : '顺序模式';
    const deckNames = [...selectedDecks].map(id => {
        const deck = allDecks.find(d => d.id === id);
        return deck ? deck.name : '';
    }).filter(Boolean).join(', ') || '多闪卡组';
    
    document.getElementById('reviewContent').innerHTML = `
        <div class="review-container">
            <div class="review-header">
                <div class="review-header-left">
                    <div class="review-deck-info">
                        <span class="material-icons-outlined">folder</span>
                        <span>${deckNames}</span>
                        <span class="review-mode-badge">${modeText}</span>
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
                    <div class="stat-item time">
                        <span class="material-icons-outlined">timer</span>
                        <span class="stat-value" id="timeSpent">0:00</span>
                    </div>
                </div>
            </div>

            <div class="cards-display" id="cardsDisplay">
                <div class="card-slot" id="leftSlot">
                    <span class="card-slot-label">已复习</span>
                    <div class="review-card" id="leftCard" style="opacity: 0;">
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
    
    startTimer();
}

// 计时器
let timerInterval = null;

function startTimer() {
    if (timerInterval) clearInterval(timerInterval);
    timerInterval = setInterval(() => {
        const elapsed = Math.floor((new Date() - sessionStats.startTime) / 1000);
        const minutes = Math.floor(elapsed / 60);
        const seconds = elapsed % 60;
        document.getElementById('timeSpent').textContent = `${minutes}:${seconds.toString().padStart(2, '0')}`;
    }, 1000);
}

function stopTimer() {
    if (timerInterval) {
        clearInterval(timerInterval);
        timerInterval = null;
    }
}

function exitReview() {
    stopTimer();
    selectedDecks.clear();
    selectedCards.clear();
    showSelectUI();
}

// 显示闪卡
function displayCards() {
    if (currentIndex >= reviewCards.length) {
        showCompleteState();
        return;
    }

    const currentCard = reviewCards[currentIndex];
    
    document.getElementById('rightCardNumber').textContent = `#${currentIndex + 1}`;
    document.getElementById('rightCardContent').innerHTML = safeRenderMarkdown(currentCard.front);
    document.getElementById('rightCardNumberBack').textContent = `#${currentIndex + 1}`;
    document.getElementById('rightCardBackContent').innerHTML = safeRenderMarkdown(currentCard.back);
    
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
        await fetch(`${API_BASE}/review/${currentCard.id}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ quality })
        });
    } catch (error) {
        console.error('提交复习结果失败:', error);
    }
    
    await sleep(300);
    await animateCardMove();
    
    currentIndex++;
    setTimeout(() => displayCards(), 150);
}

// 卡片移动动画
async function animateCardMove() {
    const leftCard = document.getElementById('leftCard');
    const rightCard = document.getElementById('rightCard');
    const currentCard = reviewCards[currentIndex];
    
    document.getElementById('leftCardNumber').textContent = `#${currentIndex + 1}`;
    document.getElementById('leftCardContent').innerHTML = safeRenderMarkdown(currentCard.back);
    
    leftCard.style.opacity = '1';
    leftCard.classList.add('flipped');
    rightCard.style.opacity = '0';
    rightCard.style.transform = 'translateX(-100%) rotateY(180deg)';
    
    await sleep(200);
    
    rightCard.style.transition = 'none';
    rightCard.style.transform = 'translateX(0) rotateY(0)';
    rightCard.style.opacity = '1';
    rightCard.offsetHeight;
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
}

// 显示完成状态
function showCompleteState() {
    stopTimer();
    
    const elapsed = Math.floor((new Date() - sessionStats.startTime) / 1000);
    const minutes = Math.floor(elapsed / 60);
    const seconds = elapsed % 60;
    const accuracy = sessionStats.completed > 0 
        ? Math.round((sessionStats.correct / sessionStats.completed) * 100) 
        : 0;
    
    document.getElementById('reviewContent').innerHTML = `
        <div class="review-complete">
            <div class="complete-icon">
                <span class="material-icons-outlined">celebration</span>
            </div>
            <h2 class="complete-title">复习完成！</h2>
            <p class="complete-desc">你已完成本次复习</p>
            
            <div class="complete-stats">
                <div class="complete-stat">
                    <div class="complete-stat-value">${sessionStats.total}</div>
                    <div class="complete-stat-label">总闪卡数</div>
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
                    <div class="complete-stat-value">${accuracy}%</div>
                    <div class="complete-stat-label">正确率</div>
                </div>
                <div class="complete-stat">
                    <div class="complete-stat-value">${minutes}:${seconds.toString().padStart(2, '0')}</div>
                    <div class="complete-stat-label">用时</div>
                </div>
            </div>
            
            <div class="review-history">
                <h3 class="history-title">
                    <span class="material-icons-outlined">history</span>
                    复习记录
                </h3>
                <div class="history-list">
                    ${sessionStats.history.map((item, index) => `
                        <div class="history-item quality-${item.quality}">
                            <span class="history-index">#${index + 1}</span>
                            <span class="history-front">${item.front.substring(0, 30)}${item.front.length > 30 ? '...' : ''}</span>
                            <span class="history-result">
                                ${item.quality === 0 ? '忘记' : item.quality === 1 ? '模糊' : '记得'}
                            </span>
                        </div>
                    `).join('')}
                </div>
            </div>
            
            <div class="complete-actions">
                <button class="btn btn-secondary" onclick="exitReview()">
                    <span class="material-icons-outlined">arrow_back</span>
                    返回选择
                </button>
                <button class="btn btn-primary" onclick="startReview()">
                    <span class="material-icons-outlined">refresh</span>
                    再复习一次
                </button>
            </div>
        </div>
    `;
}

// 安全渲染 Markdown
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
