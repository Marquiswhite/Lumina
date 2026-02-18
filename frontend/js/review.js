/**
 * 今日复习页面脚本
 */

const REVIEW_API = 'http://localhost:8000/api/flashcard';

// 状态变量
let reviewCards = [];
let currentIndex = 0;
let stats = {
    total: 0,
    completed: 0,
    correct: 0,
    fuzzy: 0,
    forgot: 0
};

// 闪卡组名称缓存
const deckNames = {};

// 页面加载时初始化
document.addEventListener('DOMContentLoaded', async () => {
    console.log('页面加载完成，开始初始化...');
    
    // 确保 marked 已初始化
    if (typeof initMarked === 'function') {
        initMarked();
        console.log('marked 初始化完成');
    }
    
    // 加载闪卡组名称
    await loadDeckNames();
    console.log('闪卡组名称加载完成:', deckNames);
    
    // 加载今日复习
    await loadTodayReview();
});

// 加载闪卡组名称
async function loadDeckNames() {
    try {
        const response = await fetch(`${REVIEW_API}/decks`);
        const data = await response.json();
        data.items.forEach(deck => {
            deckNames[deck.id] = deck.name;
        });
    } catch (error) {
        console.error('加载闪卡组名称失败:', error);
    }
}

// 获取闪卡组名称
function getDeckName(deckId) {
    return deckNames[deckId] || '未知';
}

// 安全渲染 Markdown
function safeRenderMarkdown(text) {
    if (!text) return '';
    try {
        if (typeof renderMarkdown === 'function') {
            return renderMarkdown(text);
        } else if (typeof marked !== 'undefined') {
            return marked.parse(text);
        } else {
            return text.replace(/\n/g, '<br>');
        }
    } catch (error) {
        console.error('渲染 Markdown 失败:', error);
        return text.replace(/\n/g, '<br>');
    }
}

// 加载今日待复习闪卡
async function loadTodayReview() {
    console.log('开始加载复习数据...');
    const container = document.getElementById('reviewContent');
    
    try {
        const url = `${REVIEW_API}/review/today`;
        console.log('请求 URL:', url);
        
        const response = await fetch(url);
        console.log('响应状态:', response.status);
        
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        const data = await response.json();
        console.log('获取到的数据:', data);
        
        reviewCards = data.cards;
        stats.total = data.stats.total_due;
        currentIndex = 0;
        stats.completed = 0;
        stats.correct = 0;
        stats.fuzzy = 0;
        stats.forgot = 0;
        
        if (reviewCards.length === 0) {
            showEmptyState();
        } else {
            showReviewUI();
            updateProgress();
            displayCards();
        }
    } catch (error) {
        console.error('加载复习数据失败:', error);
        container.innerHTML = `
            <div class="empty-review">
                <div class="empty-review-icon">
                    <span class="material-icons-outlined">error_outline</span>
                </div>
                <div class="empty-review-title">加载失败</div>
                <div class="empty-review-desc">错误信息: ${error.message}</div>
                <button class="btn btn-primary" onclick="loadTodayReview()">
                    <span class="material-icons-outlined">refresh</span>
                    重试
                </button>
            </div>
        `;
    }
}

// 显示空状态
function showEmptyState() {
    document.getElementById('reviewContent').innerHTML = `
        <div class="empty-review">
            <div class="empty-review-icon">
                <span class="material-icons-outlined">event_available</span>
            </div>
            <div class="empty-review-title">今日暂无待复习闪卡</div>
            <div class="empty-review-desc">太棒了！你已经完成了所有复习任务，或者还没有创建闪卡</div>
            <div style="display: flex; gap: 16px;">
                <a href="flashcard-create.html" class="btn btn-primary">
                    <span class="material-icons-outlined">add</span>
                    创建闪卡
                </a>
                <a href="flashcard.html" class="btn btn-secondary">
                    <span class="material-icons-outlined">arrow_back</span>
                    返回闪卡模块
                </a>
            </div>
        </div>
    `;
}

// 显示复习界面
function showReviewUI() {
    document.getElementById('reviewContent').innerHTML = `
        <!-- 复习头部 -->
        <div class="review-header">
            <div class="review-header-left">
                <h1 class="review-title">今日复习</h1>
                <div class="review-progress">
                    <div class="progress-bar-container">
                        <div class="progress-bar" id="progressBar" style="width: 0%"></div>
                    </div>
                    <span class="progress-text" id="progressText">0 / ${stats.total}</span>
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
            </div>
        </div>

        <!-- 闪卡展示区域 -->
        <div class="cards-display" id="cardsDisplay">
            <!-- 左侧闪卡（已复习的答案） -->
            <div class="card-slot" id="leftSlot">
                <span class="card-slot-label">已复习</span>
                <div class="review-card" id="leftCard" style="opacity: 0;">
                    <div class="review-card-face review-card-back">
                        <div class="card-header">
                            <span class="card-deck-badge">
                                <span class="material-icons-outlined" style="font-size: 14px;">folder</span>
                                <span id="leftDeckName">-</span>
                            </span>
                            <span class="card-number" id="leftCardNumber">-</span>
                        </div>
                        <div class="card-content">
                            <div class="markdown-body" id="leftCardContent">-</div>
                        </div>
                        <span class="card-label">答案</span>
                    </div>
                </div>
            </div>

            <!-- 右侧闪卡（当前问题） -->
            <div class="card-slot" id="rightSlot">
                <span class="card-slot-label">当前</span>
                <div class="review-card" id="rightCard">
                    <div class="review-card-face review-card-front">
                        <div class="card-header">
                            <span class="card-deck-badge">
                                <span class="material-icons-outlined" style="font-size: 14px;">folder</span>
                                <span id="rightDeckName">-</span>
                            </span>
                            <span class="card-number" id="rightCardNumber">-</span>
                        </div>
                        <div class="card-content">
                            <div class="markdown-body" id="rightCardContent">-</div>
                        </div>
                        <span class="card-label">问题</span>
                    </div>
                    <div class="review-card-face review-card-back">
                        <div class="card-header">
                            <span class="card-deck-badge">
                                <span class="material-icons-outlined" style="font-size: 14px;">folder</span>
                                <span id="rightDeckNameBack">-</span>
                            </span>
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

        <!-- 操作按钮 -->
        <div class="action-area" id="actionArea">
            <button class="action-btn forgot" onclick="submitAnswer(0)" id="btnForgot">
                <span class="material-icons-outlined">cancel</span>
                <span class="action-btn-text">忘记</span>
                <span class="action-btn-hint">明天再复习</span>
            </button>
            <button class="action-btn fuzzy" onclick="submitAnswer(1)" id="btnFuzzy">
                <span class="material-icons-outlined">help</span>
                <span class="action-btn-text">模糊</span>
                <span class="action-btn-hint">间隔减半</span>
            </button>
            <button class="action-btn remember" onclick="submitAnswer(2)" id="btnRemember">
                <span class="material-icons-outlined">check_circle</span>
                <span class="action-btn-text">记得</span>
                <span class="action-btn-hint">增加间隔</span>
            </button>
        </div>
    `;
}

// 显示闪卡
function displayCards() {
    if (currentIndex >= reviewCards.length) {
        showCompleteState();
        return;
    }

    const currentCard = reviewCards[currentIndex];
    
    // 更新右侧闪卡（当前问题）
    document.getElementById('rightDeckName').textContent = getDeckName(currentCard.deck_id);
    document.getElementById('rightCardNumber').textContent = `#${currentIndex + 1}`;
    document.getElementById('rightCardContent').innerHTML = safeRenderMarkdown(currentCard.front);
    
    // 更新右侧闪卡背面（答案）
    document.getElementById('rightDeckNameBack').textContent = getDeckName(currentCard.deck_id);
    document.getElementById('rightCardNumberBack').textContent = `#${currentIndex + 1}`;
    document.getElementById('rightCardBackContent').innerHTML = safeRenderMarkdown(currentCard.back);
    
    // 重置卡片状态
    document.getElementById('rightCard').classList.remove('flipped');
    
    // 启用按钮
    document.querySelectorAll('.action-btn').forEach(btn => btn.disabled = false);
}

// 提交答案
async function submitAnswer(quality) {
    if (currentIndex >= reviewCards.length) return;
    
    const currentCard = reviewCards[currentIndex];
    
    // 禁用按钮
    document.querySelectorAll('.action-btn').forEach(btn => btn.disabled = true);
    
    // 更新统计
    stats.completed++;
    if (quality === 0) stats.forgot++;
    else if (quality === 1) stats.fuzzy++;
    else stats.correct++;
    
    updateProgress();
    updateStats();
    
    // 翻转右侧卡片显示答案
    const rightCard = document.getElementById('rightCard');
    rightCard.classList.add('flipped');
    
    // 等待翻转动画
    await sleep(200);
    
    // 发送复习结果到后端
    try {
        await fetch(`${REVIEW_API}/review/${currentCard.id}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ quality })
        });
    } catch (error) {
        console.error('提交复习结果失败:', error);
    }
    
    // 等待一下让用户看到答案
    await sleep(300);
    
    // 执行动画：右侧卡片移动到左侧
    await animateCardMove();
    
    // 移动到下一张
    currentIndex++;
    
    // 延迟后显示下一张
    setTimeout(() => {
        displayCards();
    }, 150);
}

// 卡片移动动画
async function animateCardMove() {
    const leftCard = document.getElementById('leftCard');
    const rightCard = document.getElementById('rightCard');
    const currentCard = reviewCards[currentIndex];
    
    // 更新左侧卡片内容（显示刚才复习的答案）
    document.getElementById('leftDeckName').textContent = getDeckName(currentCard.deck_id);
    document.getElementById('leftCardNumber').textContent = `#${currentIndex + 1}`;
    document.getElementById('leftCardContent').innerHTML = safeRenderMarkdown(currentCard.back);
    
    // 显示左侧卡片
    leftCard.style.opacity = '1';
    leftCard.classList.add('flipped');
    
    // 右侧卡片淡出
    rightCard.style.opacity = '0';
    rightCard.style.transform = 'translateX(-100%) rotateY(180deg)';
    
    await sleep(200);
    
    // 重置右侧卡片位置
    rightCard.style.transition = 'none';
    rightCard.style.transform = 'translateX(0) rotateY(0)';
    rightCard.style.opacity = '1';
    
    // 强制重绘
    rightCard.offsetHeight;
    
    // 恢复过渡
    rightCard.style.transition = '';
}

// 更新进度
function updateProgress() {
    const percentage = stats.total > 0 ? (stats.completed / stats.total) * 100 : 0;
    document.getElementById('progressBar').style.width = `${percentage}%`;
    document.getElementById('progressText').textContent = `${stats.completed} / ${stats.total}`;
}

// 更新统计
function updateStats() {
    document.getElementById('correctCount').textContent = stats.correct;
    document.getElementById('fuzzyCount').textContent = stats.fuzzy;
    document.getElementById('forgotCount').textContent = stats.forgot;
}

// 显示完成状态
function showCompleteState() {
    document.getElementById('reviewContent').innerHTML = `
        <div class="review-complete">
            <div class="complete-icon">
                <span class="material-icons-outlined">celebration</span>
            </div>
            <h2 class="complete-title">今日复习完成！</h2>
            <p class="complete-desc">太棒了！你已完成今日所有复习任务</p>
            <div class="complete-stats">
                <div class="complete-stat">
                    <div class="complete-stat-value" style="color: var(--success-color);">${stats.correct}</div>
                    <div class="complete-stat-label">记得</div>
                </div>
                <div class="complete-stat">
                    <div class="complete-stat-value" style="color: var(--warning-color);">${stats.fuzzy}</div>
                    <div class="complete-stat-label">模糊</div>
                </div>
                <div class="complete-stat">
                    <div class="complete-stat-value" style="color: var(--danger-color);">${stats.forgot}</div>
                    <div class="complete-stat-label">忘记</div>
                </div>
            </div>
            <div style="display: flex; gap: 16px;">
                <a href="flashcard.html" class="btn btn-primary">
                    <span class="material-icons-outlined">arrow_back</span>
                    返回闪卡模块
                </a>
                <button class="btn btn-secondary" onclick="loadTodayReview()">
                    <span class="material-icons-outlined">refresh</span>
                    再次复习
                </button>
            </div>
        </div>
    `;
}

// 辅助函数
function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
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
