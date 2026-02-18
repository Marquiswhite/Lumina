/**
 * 主页仪表盘脚本
 */

const API_BASE = 'http://localhost:8000/api/flashcard';

// 名人名言/诗句列表
const quotes = [
    { text: "学而不思则罔，思而不学则殆。", author: "孔子" },
    { text: "书山有路勤为径，学海无涯苦作舟。", author: "韩愈" },
    { text: "业精于勤，荒于嬉；行成于思，毁于随。", author: "韩愈" },
    { text: "博观而约取，厚积而薄发。", author: "苏轼" },
    { text: "不积跬步，无以至千里；不积小流，无以成江海。", author: "荀子" },
    { text: "锲而舍之，朽木不折；锲而不舍，金石可镂。", author: "荀子" },
    { text: "路漫漫其修远兮，吾将上下而求索。", author: "屈原" },
    { text: "读书破万卷，下笔如有神。", author: "杜甫" },
    { text: "问渠那得清如许？为有源头活水来。", author: "朱熹" },
    { text: "纸上得来终觉浅，绝知此事要躬行。", author: "陆游" },
    { text: "黑发不知勤学早，白首方悔读书迟。", author: "颜真卿" },
    { text: "少壮不努力，老大徒伤悲。", author: "汉乐府" },
    { text: "宝剑锋从磨砺出，梅花香自苦寒来。", author: "古谚" },
    { text: "天行健，君子以自强不息。", author: "《周易》" },
    { text: "知之者不如好之者，好之者不如乐之者。", author: "孔子" },
    { text: "三人行，必有我师焉。", author: "孔子" },
    { text: "温故而知新，可以为师矣。", author: "孔子" },
    { text: "学无止境。", author: "荀子" },
    { text: "读万卷书，行万里路。", author: "刘彝" },
    { text: "吾生也有涯，而知也无涯。", author: "庄子" }
];

// 页面加载时初始化
document.addEventListener('DOMContentLoaded', async () => {
    initNavigation();
    setRandomQuote();
    await loadDashboardData();
});

// 设置随机名言
function setRandomQuote() {
    const quote = quotes[Math.floor(Math.random() * quotes.length)];
    const subtitleEl = document.querySelector('.welcome-subtitle');
    if (subtitleEl) {
        subtitleEl.innerHTML = `"${quote.text}" —— ${quote.author}`;
    }
}

// 加载仪表盘数据
async function loadDashboardData() {
    try {
        // 加载闪卡统计数据
        const statsResponse = await fetch(`${API_BASE}/review/stats`);
        if (statsResponse.ok) {
            const stats = await statsResponse.json();
            
            // 更新闪卡总数
            const flashcardCountEl = document.querySelector('.stat-card:nth-child(1) .stat-card-value');
            if (flashcardCountEl) {
                flashcardCountEl.textContent = stats.total_cards || 0;
            }
            
            // 更新闪卡趋势百分比（基于总复习次数）
            const flashcardTrendEl = document.querySelector('.stat-card:nth-child(1) .stat-card-trend span:last-child');
            if (flashcardTrendEl && stats.total_reviews > 0) {
                // 计算一个合理的趋势值（基于复习活跃度）
                const trendPercent = Math.min(100, Math.round(stats.total_reviews * 5));
                flashcardTrendEl.textContent = `+${trendPercent}%`;
            }
            
            // 更新待复习闪卡数
            const dueCardsEl = document.querySelector('.welcome-stat:nth-child(1) .welcome-stat-value');
            if (dueCardsEl) {
                dueCardsEl.textContent = stats.overdue || 0;
            }
        }
        
        // 加载闪卡组数量
        const decksResponse = await fetch(`${API_BASE}/decks`);
        if (decksResponse.ok) {
            const decksData = await decksResponse.json();
            // 可以在侧边栏显示闪卡组数量
            const deckCountBadge = document.getElementById('deckCount');
            if (deckCountBadge) {
                deckCountBadge.textContent = decksData.total || 0;
            }
        }
    } catch (error) {
        console.error('加载仪表盘数据失败:', error);
    }
}

// 初始化导航
function initNavigation() {
    // 导航项点击效果 - 只对 href="#" 的链接阻止默认行为
    document.querySelectorAll('.nav-item').forEach(item => {
        item.addEventListener('click', function(e) {
            const href = this.getAttribute('href');
            // 如果是 # 或空链接，阻止默认行为并切换 active 状态
            if (href === '#' || href === '' || !href) {
                e.preventDefault();
            }
            // 切换 active 状态
            document.querySelectorAll('.nav-item').forEach(i => i.classList.remove('active'));
            this.classList.add('active');
        });
    });

    // 快捷操作按钮点击效果
    document.querySelectorAll('.quick-action-btn').forEach(btn => {
        btn.addEventListener('click', function(e) {
            // 如果是 a 标签且有有效 href，允许正常跳转
            if (this.tagName === 'A') {
                const href = this.getAttribute('href');
                if (href && href !== '#') {
                    return; // 允许正常跳转
                }
            }
            e.preventDefault();
            const action = this.querySelector('span:last-child').textContent;
            alert(`功能开发中：${action}`);
        });
    });
}
