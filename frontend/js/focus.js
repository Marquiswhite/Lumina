/**
 * 专注模式脚本
 * 沉浸式时间显示体验
 */

// API 基础路径
const WALLPAPER_API_BASE = '/api/wallpapers';
const MUSIC_API_BASE = '/api/music';

let hideTimeout = null;
let cursorHideTimeout = null;
let isFullscreen = false;
let currentWallpaper = null;
let allWallpapers = [];
let slideshowTimer = null;
let slideshowIndex = 0;

// 音乐相关
let allMusic = [];
let currentTrack = null;
let isPlaying = false;
let isMuted = false;
let currentVolume = 0.5;
let isSeeking = false;

// 闹钟相关
let alarmCheckInterval = null;
let alarmAudio = null;
let isAlarmRinging = false;
let snoozeTimeout = null;

let settings = {
    timeFormat: '24',
    showSeconds: true,
    showDate: true,
    timeSize: 200,
    position: 'center',
    textColor: '#FFFFFF',
    textShadow: true,
    slideshowMode: 'off',
    slideshowInterval: 30,
    slideshowWallpapers: [],
    // 音乐播放器设置
    playerPosition: 'bottom-center',
    playerColor: 'dark',
    playerOpacity: 90,
    // 全屏设置
    autoHideControls: true,
    autoHideCursor: true,
    autoHidePlayer: true,
    // 闹钟设置
    alarmEnabled: false,
    alarmTime: '08:00',
    alarmLabel: '',
    alarmSound: 'default',
    alarmHideTime: false,
    alarmShowCountdown: true
};

// ========== 页面初始化 ==========

document.addEventListener('DOMContentLoaded', async () => {
    loadSettings();
    await initWallpapers();
    await initMusic();
    initTime();
    initSettings();
    initAutoHide();
    initWallpaperGallery();
    initSlideshow();
    initPlayerSettings();
    initAlarm();
    
    setInterval(updateTime, 1000);
    document.addEventListener('fullscreenchange', onFullscreenChange);
});

// ========== 闹钟功能 ==========

function initAlarm() {
    // 初始化闹钟音频
    alarmAudio = new Audio();
    alarmAudio.loop = true;
    
    // 闹钟启用开关
    const alarmEnabled = document.getElementById('alarmEnabled');
    if (alarmEnabled) {
        alarmEnabled.addEventListener('change', (e) => {
            settings.alarmEnabled = e.target.checked;
            updateAlarmUI();
            saveSettings();
            
            if (settings.alarmEnabled) {
                startAlarmCheck();
            } else {
                stopAlarmCheck();
            }
        });
    }
    
    // 闹钟时间
    const alarmTime = document.getElementById('alarmTime');
    if (alarmTime) {
        alarmTime.addEventListener('change', (e) => {
            settings.alarmTime = e.target.value;
            saveSettings();
        });
    }
    
    // 闹钟标签
    const alarmLabel = document.getElementById('alarmLabel');
    if (alarmLabel) {
        alarmLabel.addEventListener('input', (e) => {
            settings.alarmLabel = e.target.value;
            saveSettings();
        });
    }
    
    // 闹钟铃声
    const alarmSound = document.getElementById('alarmSound');
    if (alarmSound) {
        alarmSound.addEventListener('change', (e) => {
            settings.alarmSound = e.target.value;
            saveSettings();
        });
    }
    
    // 闹钟模式时隐藏时间
    const alarmHideTime = document.getElementById('alarmHideTime');
    if (alarmHideTime) {
        alarmHideTime.addEventListener('change', (e) => {
            settings.alarmHideTime = e.target.checked;
            saveSettings();
            updateTimeDisplay();
        });
    }
    
    // 显示倒计时
    const alarmShowCountdown = document.getElementById('alarmShowCountdown');
    if (alarmShowCountdown) {
        alarmShowCountdown.addEventListener('change', (e) => {
            settings.alarmShowCountdown = e.target.checked;
            saveSettings();
        });
    }
    
    // 如果闹钟已启用，开始检查
    if (settings.alarmEnabled) {
        startAlarmCheck();
    }
}

function updateAlarmUI() {
    const groups = ['alarmTimeGroup', 'alarmLabelGroup', 'alarmSoundGroup', 'alarmHideTimeGroup', 'alarmCountdownGroup'];
    groups.forEach(id => {
        const el = document.getElementById(id);
        if (el) {
            el.style.display = settings.alarmEnabled ? 'block' : 'none';
        }
    });
}

function startAlarmCheck() {
    if (alarmCheckInterval) clearInterval(alarmCheckInterval);
    
    alarmCheckInterval = setInterval(() => {
        if (!settings.alarmEnabled || isAlarmRinging) return;
        
        const now = new Date();
        const currentTime = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`;
        
        if (currentTime === settings.alarmTime && now.getSeconds() === 0) {
            triggerAlarm();
        }
    }, 1000);
}

function stopAlarmCheck() {
    if (alarmCheckInterval) {
        clearInterval(alarmCheckInterval);
        alarmCheckInterval = null;
    }
}

function triggerAlarm() {
    isAlarmRinging = true;
    
    // 播放铃声
    playAlarmSound();
    
    // 显示闹钟弹窗
    const popup = document.getElementById('alarmPopup');
    const popupTime = document.getElementById('alarmPopupTime');
    const popupLabel = document.getElementById('alarmPopupLabel');
    
    if (popupTime) popupTime.textContent = settings.alarmTime;
    if (popupLabel) popupLabel.textContent = settings.alarmLabel || '闹钟';
    if (popup) popup.classList.add('active');
    
    // 震动（如果支持）
    if (navigator.vibrate) {
        navigator.vibrate([500, 200, 500, 200, 500]);
    }
}

function playAlarmSound() {
    // 使用 Web Audio API 生成铃声
    const audioContext = new (window.AudioContext || window.webkitAudioContext)();
    
    function playTone(frequency, duration, startTime) {
        const oscillator = audioContext.createOscillator();
        const gainNode = audioContext.createGain();
        
        oscillator.connect(gainNode);
        gainNode.connect(audioContext.destination);
        
        oscillator.frequency.value = frequency;
        oscillator.type = 'sine';
        
        gainNode.gain.setValueAtTime(0.3, startTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, startTime + duration);
        
        oscillator.start(startTime);
        oscillator.stop(startTime + duration);
    }
    
    // 根据铃声类型播放不同音调
    const now = audioContext.currentTime;
    
    if (settings.alarmSound === 'gentle') {
        // 轻柔铃声
        playTone(440, 0.5, now);
        playTone(523, 0.5, now + 0.6);
        playTone(440, 0.5, now + 1.2);
    } else if (settings.alarmSound === 'energetic') {
        // 活力铃声
        playTone(880, 0.2, now);
        playTone(1100, 0.2, now + 0.25);
        playTone(880, 0.2, now + 0.5);
        playTone(1100, 0.2, now + 0.75);
    } else {
        // 默认铃声
        playTone(660, 0.3, now);
        playTone(880, 0.3, now + 0.4);
        playTone(660, 0.3, now + 0.8);
    }
    
    // 循环播放
    alarmAudio = setTimeout(() => {
        if (isAlarmRinging) {
            playAlarmSound();
        }
    }, 2000);
}

function snoozeAlarm() {
    dismissAlarm();
    
    // 5分钟后再次提醒
    snoozeTimeout = setTimeout(() => {
        triggerAlarm();
    }, 5 * 60 * 1000);
    
    alert('将在5分钟后再次提醒');
}

function dismissAlarm() {
    isAlarmRinging = false;
    
    // 停止铃声
    if (alarmAudio) {
        clearTimeout(alarmAudio);
        alarmAudio = null;
    }
    
    // 隐藏弹窗
    const popup = document.getElementById('alarmPopup');
    if (popup) popup.classList.remove('active');
    
    // 停止震动
    if (navigator.vibrate) {
        navigator.vibrate(0);
    }
}

function getTimeUntilAlarm() {
    if (!settings.alarmEnabled) return null;
    
    const now = new Date();
    const [hours, minutes] = settings.alarmTime.split(':').map(Number);
    
    const alarmDate = new Date();
    alarmDate.setHours(hours, minutes, 0, 0);
    
    // 如果闹钟时间已过，设置为明天
    if (alarmDate <= now) {
        alarmDate.setDate(alarmDate.getDate() + 1);
    }
    
    return alarmDate - now;
}

function formatCountdown(ms) {
    const totalSeconds = Math.floor(ms / 1000);
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    
    if (hours > 0) {
        return `${hours}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
    }
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
}

// ========== 音乐功能 ==========

async function initMusic() {
    try {
        const response = await fetch(`${MUSIC_API_BASE}/list`);
        const data = await response.json();
        
        allMusic = data.music || [];
        currentVolume = data.volume || 0.5;
        isPlaying = data.is_playing || false;
        
        if (data.current_track_id) {
            currentTrack = allMusic.find(m => m.id === data.current_track_id);
        }
        
        const volumeSlider = document.getElementById('volumeSlider');
        if (volumeSlider) {
            volumeSlider.value = currentVolume * 100;
        }
        
        const audioPlayer = document.getElementById('audioPlayer');
        if (audioPlayer) {
            audioPlayer.volume = currentVolume;
            
            audioPlayer.addEventListener('ended', onTrackEnded);
            audioPlayer.addEventListener('timeupdate', updateProgress);
            audioPlayer.addEventListener('loadedmetadata', onMetadataLoaded);
        }
        
        const progressSlider = document.getElementById('progressSlider');
        if (progressSlider) {
            progressSlider.addEventListener('input', onProgressInput);
            progressSlider.addEventListener('change', onProgressChange);
        }
        
        if (currentTrack && isPlaying) {
            playTrack(currentTrack);
        } else if (currentTrack) {
            updateMusicDisplay(currentTrack);
            showMusicPlayer();
        }
        
        if (volumeSlider) {
            volumeSlider.addEventListener('input', (e) => {
                currentVolume = e.target.value / 100;
                audioPlayer.volume = currentVolume;
                updateVolumeIcon();
                saveMusicSettings();
            });
        }
        
    } catch (error) {
        console.error('加载音乐失败:', error);
    }
}

function onMetadataLoaded() {
    const audioPlayer = document.getElementById('audioPlayer');
    const totalTime = document.getElementById('totalTime');
    const progressSlider = document.getElementById('progressSlider');
    
    if (audioPlayer.duration && !isNaN(audioPlayer.duration)) {
        totalTime.textContent = formatTime(audioPlayer.duration);
        progressSlider.max = Math.floor(audioPlayer.duration);
    }
}

function updateProgress() {
    if (isSeeking) return;
    
    const audioPlayer = document.getElementById('audioPlayer');
    const currentTimeEl = document.getElementById('currentTime');
    const progressSlider = document.getElementById('progressSlider');
    
    if (audioPlayer.duration && !isNaN(audioPlayer.duration)) {
        currentTimeEl.textContent = formatTime(audioPlayer.currentTime);
        progressSlider.value = Math.floor(audioPlayer.currentTime);
    }
}

function onProgressInput(e) {
    isSeeking = true;
    const currentTimeEl = document.getElementById('currentTime');
    currentTimeEl.textContent = formatTime(e.target.value);
}

function onProgressChange(e) {
    const audioPlayer = document.getElementById('audioPlayer');
    audioPlayer.currentTime = e.target.value;
    isSeeking = false;
}

function formatTime(seconds) {
    if (isNaN(seconds)) return '0:00';
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
}

function openMusicLibrary() {
    renderMusicLibrary();
    document.getElementById('musicLibrary').classList.add('open');
}

function closeMusicLibrary() {
    document.getElementById('musicLibrary').classList.remove('open');
}

function renderMusicLibrary() {
    const presetMusic = allMusic.filter(m => m.is_preset);
    const userMusic = allMusic.filter(m => !m.is_preset);
    
    const presetContainer = document.getElementById('presetMusic');
    const userContainer = document.getElementById('userMusic');
    const userSection = document.getElementById('userMusicSection');
    
    if (presetContainer) {
        presetContainer.innerHTML = presetMusic.map(m => createMusicItem(m)).join('');
    }
    
    if (userSection && userContainer) {
        if (userMusic.length === 0) {
            userSection.style.display = 'none';
        } else {
            userSection.style.display = 'block';
            userContainer.innerHTML = userMusic.map(m => createMusicItem(m)).join('');
        }
    }
}

function createMusicItem(music) {
    return `
        <div class="music-item ${currentTrack?.id === music.id ? 'active' : ''}" onclick="playTrackById('${music.id}')">
            <div class="music-item-icon">
                <span class="material-icons-outlined">music_note</span>
            </div>
            <div class="music-item-info">
                <div class="music-item-name">${music.name}</div>
                ${music.artist ? `<div class="music-item-artist">${music.artist}</div>` : ''}
            </div>
            ${!music.is_preset ? `
                <button class="delete-btn" onclick="event.stopPropagation(); deleteMusic('${music.id}')" title="删除">
                    <span class="material-icons-outlined">delete</span>
                </button>
            ` : ''}
        </div>
    `;
}

function playTrackById(musicId) {
    const music = allMusic.find(m => m.id === musicId);
    if (music) {
        playTrack(music);
    }
}

function playTrack(music) {
    const audioPlayer = document.getElementById('audioPlayer');
    currentTrack = music;
    
    audioPlayer.src = music.url;
    audioPlayer.play().then(() => {
        isPlaying = true;
        updateMusicDisplay(music);
        updatePlayButton();
        showMusicPlayer();
    }).catch(err => {
        console.error('播放失败:', err);
    });
    
    saveMusicSettings();
    renderMusicLibrary();
}

function togglePlay() {
    const audioPlayer = document.getElementById('audioPlayer');
    
    if (isPlaying) {
        audioPlayer.pause();
        isPlaying = false;
    } else {
        if (currentTrack) {
            audioPlayer.play();
            isPlaying = true;
        } else if (allMusic.length > 0) {
            playTrack(allMusic[0]);
            return;
        }
    }
    
    updatePlayButton();
    saveMusicSettings();
}

function prevTrack() {
    if (allMusic.length === 0) return;
    
    const currentIndex = allMusic.findIndex(m => m.id === currentTrack?.id);
    const prevIndex = (currentIndex - 1 + allMusic.length) % allMusic.length;
    playTrack(allMusic[prevIndex]);
}

function nextTrack() {
    if (allMusic.length === 0) return;
    
    const currentIndex = allMusic.findIndex(m => m.id === currentTrack?.id);
    const nextIndex = (currentIndex + 1) % allMusic.length;
    playTrack(allMusic[nextIndex]);
}

function onTrackEnded() {
    nextTrack();
}

function updateMusicDisplay(music) {
    document.getElementById('musicTitle').textContent = music.name;
    document.getElementById('musicArtist').textContent = music.artist || '-';
}

function updatePlayButton() {
    const playBtn = document.getElementById('playBtn');
    const icon = playBtn.querySelector('.material-icons-outlined');
    icon.textContent = isPlaying ? 'pause' : 'play_arrow';
}

function toggleMute() {
    const audioPlayer = document.getElementById('audioPlayer');
    
    if (isMuted) {
        audioPlayer.volume = currentVolume;
        isMuted = false;
    } else {
        audioPlayer.volume = 0;
        isMuted = true;
    }
    
    updateVolumeIcon();
}

function updateVolumeIcon() {
    const volumeBtn = document.getElementById('volumeBtn');
    const icon = volumeBtn.querySelector('.material-icons-outlined');
    
    if (isMuted || currentVolume === 0) {
        icon.textContent = 'volume_off';
    } else if (currentVolume < 0.5) {
        icon.textContent = 'volume_down';
    } else {
        icon.textContent = 'volume_up';
    }
}

function showMusicPlayer() {
    document.getElementById('musicPlayer').classList.add('visible');
}

function closeMusicPlayer() {
    document.getElementById('musicPlayer').classList.remove('visible');
}

async function saveMusicSettings() {
    try {
        await fetch(`${MUSIC_API_BASE}/settings`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                current_track_id: currentTrack?.id,
                volume: currentVolume,
                is_playing: isPlaying,
                loop_mode: 'none'
            })
        });
    } catch (error) {
        console.error('保存音乐设置失败:', error);
    }
}

async function deleteMusic(musicId) {
    if (!confirm('确定要删除这首音乐吗？')) return;
    
    try {
        const response = await fetch(`${MUSIC_API_BASE}/${musicId}`, {
            method: 'DELETE'
        });
        
        if (response.ok) {
            allMusic = allMusic.filter(m => m.id !== musicId);
            
            if (currentTrack?.id === musicId) {
                if (allMusic.length > 0) {
                    playTrack(allMusic[0]);
                } else {
                    currentTrack = null;
                    closeMusicPlayer();
                }
            }
            
            renderMusicLibrary();
        }
    } catch (error) {
        console.error('删除音乐失败:', error);
        alert('删除音乐失败');
    }
}

async function clearUserMusic() {
    if (!confirm('确定要清空所有自定义音乐吗？')) return;
    
    const userMusic = allMusic.filter(m => !m.is_preset);
    
    for (const music of userMusic) {
        try {
            await fetch(`${MUSIC_API_BASE}/${music.id}`, { method: 'DELETE' });
        } catch (error) {
            console.error(`删除音乐 ${music.id} 失败:`, error);
        }
    }
    
    allMusic = allMusic.filter(m => m.is_preset);
    renderMusicLibrary();
}


// 上传音乐
document.getElementById('musicUpload')?.addEventListener('change', async (e) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    
    for (const file of files) {
        if (!file.type.startsWith('audio/')) {
            alert(`${file.name} 不是音频文件`);
            continue;
        }
        
        try {
            const formData = new FormData();
            formData.append('file', file);
            
            const response = await fetch(`${MUSIC_API_BASE}/upload`, {
                method: 'POST',
                body: formData
            });
            
            if (response.ok) {
                const data = await response.json();
                if (data.music) {
                    allMusic.push(data.music);
                }
            } else {
                alert(`上传 ${file.name} 失败`);
            }
        } catch (error) {
            console.error('上传音乐失败:', error);
            alert(`上传 ${file.name} 失败`);
        }
    }
    
    renderMusicLibrary();
    e.target.value = '';
});

// ========== 播放器设置 ==========

function initPlayerSettings() {
    applyPlayerSettings();
    
    // 播放器位置
    document.querySelectorAll('#playerPositionGrid .position-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('#playerPositionGrid .position-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            settings.playerPosition = btn.dataset.position;
            applyPlayerSettings();
            saveSettings();
        });
    });
    
    // 播放器颜色
    document.querySelectorAll('#playerColorOptions .color-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('#playerColorOptions .color-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            settings.playerColor = btn.dataset.color;
            applyPlayerSettings();
            saveSettings();
        });
    });
    
    // 播放器透明度
    const opacitySlider = document.getElementById('playerOpacity');
    const opacityValue = document.getElementById('playerOpacityValue');
    if (opacitySlider) {
        opacitySlider.addEventListener('input', (e) => {
            settings.playerOpacity = parseInt(e.target.value);
            opacityValue.textContent = settings.playerOpacity;
            applyPlayerSettings();
        });
        opacitySlider.addEventListener('change', saveSettings);
    }
    
    // 全屏设置
    document.getElementById('autoHideControls')?.addEventListener('change', (e) => {
        settings.autoHideControls = e.target.checked;
        saveSettings();
    });
    
    document.getElementById('autoHideCursor')?.addEventListener('change', (e) => {
        settings.autoHideCursor = e.target.checked;
        saveSettings();
    });
    
    document.getElementById('autoHidePlayer')?.addEventListener('change', (e) => {
        settings.autoHidePlayer = e.target.checked;
        saveSettings();
    });
}

function applyPlayerSettings() {
    const player = document.getElementById('musicPlayer');
    
    // 移除所有位置类
    player.classList.remove('position-top-left', 'position-top-center', 'position-top-right',
                           'position-center-left', 'position-center', 'position-center-right',
                           'position-bottom-left', 'position-bottom-center', 'position-bottom-right');
    
    // 添加新位置类
    player.classList.add(`position-${settings.playerPosition}`);
    
    // 移除所有颜色主题类
    player.classList.remove('theme-light', 'theme-blue', 'theme-purple', 'theme-green');
    
    // 添加新颜色主题
    if (settings.playerColor !== 'dark') {
        player.classList.add(`theme-${settings.playerColor}`);
    }
    
    // 设置透明度
    const opacity = settings.playerOpacity / 100;
    
    // 根据颜色主题设置背景
    if (settings.playerColor === 'dark') {
        player.style.background = `rgba(30, 30, 30, ${opacity})`;
    } else if (settings.playerColor === 'light') {
        player.style.background = `rgba(245, 245, 245, ${opacity})`;
    } else if (settings.playerColor === 'blue') {
        player.style.background = `rgba(0, 113, 227, ${opacity})`;
    } else if (settings.playerColor === 'purple') {
        player.style.background = `rgba(139, 92, 246, ${opacity})`;
    } else if (settings.playerColor === 'green') {
        player.style.background = `rgba(16, 185, 129, ${opacity})`;
    }
}

// ========== 壁纸功能 ==========

async function initWallpapers() {
    try {
        const response = await fetch(`${WALLPAPER_API_BASE}/list`);
        const data = await response.json();
        
        allWallpapers = data.wallpapers || [];
        
        if (allWallpapers.length === 0) {
            await initPresetWallpapers();
            const retryResponse = await fetch(`${WALLPAPER_API_BASE}/list`);
            const retryData = await retryResponse.json();
            allWallpapers = retryData.wallpapers || [];
        }
        
        if (data.current_wallpaper_id) {
            currentWallpaper = allWallpapers.find(w => w.id === data.current_wallpaper_id);
        }
        
        if (!currentWallpaper && allWallpapers.length > 0) {
            currentWallpaper = allWallpapers[0];
        }
        
        if (currentWallpaper) {
            setWallpaper(currentWallpaper);
        }
        
        if (data.slideshow) {
            settings.slideshowMode = data.slideshow.mode || 'off';
            settings.slideshowInterval = data.slideshow.interval || 30;
            settings.slideshowWallpapers = data.slideshow.selected_wallpapers || [];
        }
        
        updateSlideshowUI();
        renderSlideshowSelection();
        
    } catch (error) {
        console.error('加载壁纸失败:', error);
        document.getElementById('wallpaper').style.background = 'linear-gradient(135deg, #1a1a2e 0%, #16213e 100%)';
    }
}

async function initPresetWallpapers() {
    try {
        await fetch(`${WALLPAPER_API_BASE}/init-presets`, { method: 'POST' });
    } catch (error) {
        console.error('初始化预设壁纸失败:', error);
    }
}

function setWallpaper(wallpaper) {
    currentWallpaper = wallpaper;
    const wallpaperEl = document.getElementById('wallpaper');
    wallpaperEl.style.backgroundImage = `url(${wallpaper.url})`;
    wallpaperEl.style.backgroundSize = 'cover';
    wallpaperEl.style.backgroundPosition = 'center';
    saveWallpaperSettings();
    updateGallerySelection();
}

function saveWallpaperSettings() {
    fetch(`${WALLPAPER_API_BASE}/settings`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            current_wallpaper_id: currentWallpaper?.id,
            slideshow: {
                mode: settings.slideshowMode,
                interval: settings.slideshowInterval,
                selected_wallpapers: settings.slideshowWallpapers
            }
        })
    }).catch(err => console.error('保存设置失败:', err));
}

function initAutoHide() {
    document.addEventListener('mousemove', showControls);
}

function showControls() {
    const container = document.querySelector('.focus-container');
    const toolbar = document.getElementById('toolbar');
    const controls = document.getElementById('controls');
    const settingsPanel = document.getElementById('settingsPanel');
    const wallpaperGallery = document.getElementById('wallpaperGallery');
    const musicLibrary = document.getElementById('musicLibrary');
    const musicPlayer = document.getElementById('musicPlayer');
    
    if (settings.autoHideCursor && isFullscreen) {
        container.classList.remove('hide-cursor');
        if (cursorHideTimeout) clearTimeout(cursorHideTimeout);
    }
    
    if (settings.autoHideControls || !isFullscreen) {
        toolbar.style.opacity = '1';
        toolbar.style.pointerEvents = 'auto';
        controls.style.opacity = '1';
        controls.style.pointerEvents = 'auto';
    }
    
    if ((settings.autoHidePlayer || !isFullscreen) && musicPlayer.classList.contains('visible')) {
        musicPlayer.style.opacity = '1';
        musicPlayer.style.pointerEvents = 'auto';
    }
    
    if (hideTimeout) clearTimeout(hideTimeout);
    
    hideTimeout = setTimeout(() => {
        if (settingsPanel.classList.contains('open') || 
            wallpaperGallery.classList.contains('open') || 
            musicLibrary.classList.contains('open')) return;
        
        if (isFullscreen) {
            if (settings.autoHideControls) {
                toolbar.style.opacity = '0';
                toolbar.style.pointerEvents = 'none';
                controls.style.opacity = '0';
                controls.style.pointerEvents = 'none';
            }
            
            if (settings.autoHidePlayer && musicPlayer.classList.contains('visible')) {
                musicPlayer.style.opacity = '0';
                musicPlayer.style.pointerEvents = 'none';
            }
            
            if (settings.autoHideCursor) {
                cursorHideTimeout = setTimeout(() => {
                    container.classList.add('hide-cursor');
                }, 1000);
            }
        }
    }, 10000);
}

function onFullscreenChange() {
    const container = document.querySelector('.focus-container');
    isFullscreen = !!document.fullscreenElement;
    
    if (isFullscreen) {
        container.classList.add('fullscreen');
    } else {
        container.classList.remove('fullscreen');
        container.classList.remove('hide-cursor');
        showControls();
    }
}

function prevWallpaper() {
    if (allWallpapers.length === 0) return;
    const currentIndex = allWallpapers.findIndex(w => w.id === currentWallpaper?.id);
    const prevIndex = (currentIndex - 1 + allWallpapers.length) % allWallpapers.length;
    selectWallpaper(allWallpapers[prevIndex]);
}

function nextWallpaper() {
    if (allWallpapers.length === 0) return;
    const currentIndex = allWallpapers.findIndex(w => w.id === currentWallpaper?.id);
    const nextIndex = (currentIndex + 1) % allWallpapers.length;
    selectWallpaper(allWallpapers[nextIndex]);
}

function selectWallpaper(wallpaper) {
    const wallpaperEl = document.getElementById('wallpaper');
    wallpaperEl.style.opacity = '0';
    
    setTimeout(() => {
        setWallpaper(wallpaper);
        wallpaperEl.style.opacity = '1';
    }, 300);
}

function toggleFullscreen() {
    const container = document.querySelector('.focus-container');
    
    if (!document.fullscreenElement) {
        container.requestFullscreen().catch(err => {
            console.log('无法进入全屏模式:', err);
        });
    } else {
        document.exitFullscreen();
    }
}

// ========== 时间显示 ==========

function initTime() {
    updateTime();
}

function updateTime() {
    const now = new Date();
    const timeText = document.getElementById('timeText');
    const dateText = document.getElementById('dateText');
    const timeDisplay = document.getElementById('timeDisplay');
    
    // 检查是否应该隐藏时间（闹钟模式）
    if (settings.alarmEnabled && settings.alarmHideTime) {
        // 显示倒计时
        if (settings.alarmShowCountdown) {
            const timeUntilAlarm = getTimeUntilAlarm();
            if (timeUntilAlarm !== null) {
                timeText.textContent = formatCountdown(timeUntilAlarm);
                timeText.className = 'time-text countdown-display';
                dateText.textContent = settings.alarmLabel || '距离闹钟';
                dateText.style.display = 'block';
                dateText.className = 'date-text countdown-label';
                return;
            }
        } else {
            timeDisplay.style.display = 'none';
            return;
        }
    } else {
        timeDisplay.style.display = 'flex';
        timeText.className = 'time-text';
        dateText.className = 'date-text';
    }
    
    let hours = now.getHours();
    let minutes = now.getMinutes();
    let seconds = now.getSeconds();
    let period = '';
    
    if (settings.timeFormat === '12') {
        period = hours >= 12 ? ' PM' : ' AM';
        hours = hours % 12 || 12;
    }
    
    const hoursStr = hours.toString().padStart(2, '0');
    const minutesStr = minutes.toString().padStart(2, '0');
    const secondsStr = seconds.toString().padStart(2, '0');
    
    let timeString = `${hoursStr}:${minutesStr}`;
    if (settings.showSeconds) timeString += `:${secondsStr}`;
    timeString += period;
    
    timeText.textContent = timeString;
    
    if (settings.showDate) {
        const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
        dateText.textContent = now.toLocaleDateString('zh-CN', options);
        dateText.style.display = 'block';
    } else {
        dateText.style.display = 'none';
    }
}

function updateTimeDisplay() {
    updateTime();
}

// ========== 设置 ==========

function initSettings() {
    // 时间格式
    document.querySelectorAll('input[name="timeFormat"]').forEach(radio => {
        radio.addEventListener('change', (e) => {
            settings.timeFormat = e.target.value;
            saveSettings();
            updateTime();
        });
    });
    
    // 显示秒数
    document.getElementById('showSeconds').addEventListener('change', (e) => {
        settings.showSeconds = e.target.checked;
        saveSettings();
        updateTime();
    });
    
    // 显示日期
    document.getElementById('showDate').addEventListener('change', (e) => {
        settings.showDate = e.target.checked;
        saveSettings();
        updateTime();
    });
    
    // 时间大小
    const sizeSlider = document.getElementById('timeSize');
    const sizeValue = document.getElementById('sizeValue');
    sizeSlider.addEventListener('input', (e) => {
        settings.timeSize = parseInt(e.target.value);
        sizeValue.textContent = settings.timeSize;
        document.getElementById('timeText').style.fontSize = `${settings.timeSize}px`;
    });
    sizeSlider.addEventListener('change', saveSettings);
    
    // 时间位置
    document.querySelectorAll('.position-btn').forEach(btn => {
        if (btn.closest('#playerPositionGrid')) return;
        btn.addEventListener('click', () => {
            document.querySelectorAll('.position-btn').forEach(b => {
                if (!b.closest('#playerPositionGrid')) b.classList.remove('active');
            });
            btn.classList.add('active');
            settings.position = btn.dataset.position;
            updatePosition();
            saveSettings();
        });
    });
    
    // 文字颜色
    document.querySelectorAll('.color-btn').forEach(btn => {
        if (btn.closest('#playerColorOptions')) return;
        btn.addEventListener('click', () => {
            document.querySelectorAll('.color-btn').forEach(b => {
                if (!b.closest('#playerColorOptions')) b.classList.remove('active');
            });
            btn.classList.add('active');
            settings.textColor = btn.dataset.color;
            document.getElementById('timeText').style.color = settings.textColor;
            document.getElementById('dateText').style.color = settings.textColor;
            saveSettings();
        });
    });
    
    // 文字阴影
    document.getElementById('textShadow').addEventListener('change', (e) => {
        settings.textShadow = e.target.checked;
        updateTextShadow();
        saveSettings();
    });
    
    // 循环模式
    document.querySelectorAll('input[name="slideshowMode"]').forEach(radio => {
        radio.addEventListener('change', (e) => {
            settings.slideshowMode = e.target.value;
            updateSlideshowUI();
            saveSettings();
            saveWallpaperSettings();
            restartSlideshow();
        });
    });
    
    // 循环间隔
    const intervalSlider = document.getElementById('slideshowInterval');
    const intervalValue = document.getElementById('intervalValue');
    intervalSlider.addEventListener('input', (e) => {
        settings.slideshowInterval = parseInt(e.target.value);
        intervalValue.textContent = settings.slideshowInterval;
    });
    intervalSlider.addEventListener('change', () => {
        saveSettings();
        saveWallpaperSettings();
        restartSlideshow();
    });
}

function updatePosition() {
    const timeDisplay = document.getElementById('timeDisplay');
    timeDisplay.className = 'time-display ' + settings.position;
}

function updateTextShadow() {
    const timeText = document.getElementById('timeText');
    const dateText = document.getElementById('dateText');
    
    if (settings.textShadow) {
        timeText.classList.remove('no-shadow');
        dateText.classList.remove('no-shadow');
    } else {
        timeText.classList.add('no-shadow');
        dateText.classList.add('no-shadow');
    }
}

function toggleSettings() {
    const panel = document.getElementById('settingsPanel');
    panel.classList.toggle('open');
}

function saveSettings() {
    localStorage.setItem('focusSettings', JSON.stringify(settings));
}

function loadSettings() {
    const saved = localStorage.getItem('focusSettings');
    if (saved) {
        settings = { ...settings, ...JSON.parse(saved) };
    }
    
    // 应用设置到 UI
    const formatRadio = document.querySelector(`input[name="timeFormat"][value="${settings.timeFormat}"]`);
    if (formatRadio) formatRadio.checked = true;
    
    const showSecondsEl = document.getElementById('showSeconds');
    if (showSecondsEl) showSecondsEl.checked = settings.showSeconds;
    
    const showDateEl = document.getElementById('showDate');
    if (showDateEl) showDateEl.checked = settings.showDate;
    
    const sizeSlider = document.getElementById('timeSize');
    if (sizeSlider) {
        sizeSlider.value = settings.timeSize;
        document.getElementById('sizeValue').textContent = settings.timeSize;
    }
    
    const textShadowEl = document.getElementById('textShadow');
    if (textShadowEl) textShadowEl.checked = settings.textShadow;
    
    const slideshowModeRadio = document.querySelector(`input[name="slideshowMode"][value="${settings.slideshowMode}"]`);
    if (slideshowModeRadio) slideshowModeRadio.checked = true;
    
    const intervalSlider = document.getElementById('slideshowInterval');
    if (intervalSlider) {
        intervalSlider.value = settings.slideshowInterval;
        document.getElementById('intervalValue').textContent = settings.slideshowInterval;
    }
    
    // 时间位置
    document.querySelectorAll('.position-btn').forEach(btn => {
        if (!btn.closest('#playerPositionGrid')) {
            btn.classList.toggle('active', btn.dataset.position === settings.position);
        }
    });
    
    // 时间颜色
    document.querySelectorAll('.color-btn').forEach(btn => {
        if (!btn.closest('#playerColorOptions')) {
            btn.classList.toggle('active', btn.dataset.color === settings.textColor);
        }
    });
    
    // 播放器位置
    document.querySelectorAll('#playerPositionGrid .position-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.position === settings.playerPosition);
    });
    
    // 播放器颜色
    document.querySelectorAll('#playerColorOptions .color-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.color === settings.playerColor);
    });
    
    // 播放器透明度
    const opacitySlider = document.getElementById('playerOpacity');
    if (opacitySlider) {
        opacitySlider.value = settings.playerOpacity;
        document.getElementById('playerOpacityValue').textContent = settings.playerOpacity;
    }
    
    // 全屏设置
    const autoHideControlsEl = document.getElementById('autoHideControls');
    if (autoHideControlsEl) autoHideControlsEl.checked = settings.autoHideControls;
    
    const autoHideCursorEl = document.getElementById('autoHideCursor');
    if (autoHideCursorEl) autoHideCursorEl.checked = settings.autoHideCursor;
    
    const autoHidePlayerEl = document.getElementById('autoHidePlayer');
    if (autoHidePlayerEl) autoHidePlayerEl.checked = settings.autoHidePlayer;
    
    // 闹钟设置
    const alarmEnabledEl = document.getElementById('alarmEnabled');
    if (alarmEnabledEl) alarmEnabledEl.checked = settings.alarmEnabled;
    
    const alarmTimeEl = document.getElementById('alarmTime');
    if (alarmTimeEl) alarmTimeEl.value = settings.alarmTime;
    
    const alarmLabelEl = document.getElementById('alarmLabel');
    if (alarmLabelEl) alarmLabelEl.value = settings.alarmLabel || '';
    
    const alarmSoundEl = document.getElementById('alarmSound');
    if (alarmSoundEl) alarmSoundEl.value = settings.alarmSound;
    
    const alarmHideTimeEl = document.getElementById('alarmHideTime');
    if (alarmHideTimeEl) alarmHideTimeEl.checked = settings.alarmHideTime;
    
    const alarmShowCountdownEl = document.getElementById('alarmShowCountdown');
    if (alarmShowCountdownEl) alarmShowCountdownEl.checked = settings.alarmShowCountdown;
    
    // 更新闹钟UI
    updateAlarmUI();
    
    const timeText = document.getElementById('timeText');
    if (timeText) {
        timeText.style.fontSize = `${settings.timeSize}px`;
        timeText.style.color = settings.textColor;
    }
    
    const dateText = document.getElementById('dateText');
    if (dateText) {
        dateText.style.color = settings.textColor;
    }
    
    updatePosition();
    updateTextShadow();
}

// ========== 壁纸循环功能 ==========

function initSlideshow() {
    if (settings.slideshowMode !== 'off') {
        startSlideshow();
    }
}

function updateSlideshowUI() {
    const intervalGroup = document.getElementById('slideshowIntervalGroup');
    const selectionGroup = document.getElementById('slideshowSelectionGroup');
    
    if (intervalGroup) {
        intervalGroup.style.display = settings.slideshowMode === 'off' ? 'none' : 'block';
    }
    if (selectionGroup) {
        selectionGroup.style.display = settings.slideshowMode === 'off' ? 'none' : 'block';
    }
}

function renderSlideshowSelection() {
    const container = document.getElementById('slideshowSelection');
    if (!container) return;
    
    container.innerHTML = allWallpapers.map(wp => `
        <div class="slideshow-item ${settings.slideshowWallpapers.includes(wp.id) ? 'selected' : ''}" 
             data-id="${wp.id}" 
             onclick="toggleSlideshowWallpaper('${wp.id}')">
            <img src="${wp.thumb || wp.url}" alt="${wp.name || '壁纸'}">
            <div class="check-mark">
                <span class="material-icons-outlined">check</span>
            </div>
        </div>
    `).join('');
}

function toggleSlideshowWallpaper(id) {
    const index = settings.slideshowWallpapers.indexOf(id);
    
    if (index === -1) {
        settings.slideshowWallpapers.push(id);
    } else {
        settings.slideshowWallpapers.splice(index, 1);
    }
    
    saveSettings();
    saveWallpaperSettings();
    renderSlideshowSelection();
    restartSlideshow();
}

function startSlideshow() {
    if (settings.slideshowMode === 'off' || settings.slideshowWallpapers.length === 0) return;
    
    stopSlideshow();
    
    slideshowTimer = setInterval(() => {
        const wallpapers = settings.slideshowWallpapers
            .map(id => allWallpapers.find(w => w.id === id))
            .filter(w => w);
        
        if (wallpapers.length === 0) return;
        
        let nextIndex;
        if (settings.slideshowMode === 'random') {
            nextIndex = Math.floor(Math.random() * wallpapers.length);
        } else {
            slideshowIndex = (slideshowIndex + 1) % wallpapers.length;
            nextIndex = slideshowIndex;
        }
        
        selectWallpaper(wallpapers[nextIndex]);
    }, settings.slideshowInterval * 1000);
}

function stopSlideshow() {
    if (slideshowTimer) {
        clearInterval(slideshowTimer);
        slideshowTimer = null;
    }
}

function restartSlideshow() {
    stopSlideshow();
    if (settings.slideshowMode !== 'off') {
        startSlideshow();
    }
}

// ========== 壁纸库功能 ==========

function initWallpaperGallery() {
    const uploadInput = document.getElementById('wallpaperUpload');
    if (uploadInput) {
        uploadInput.addEventListener('change', handleWallpaperUpload);
    }
    renderWallpaperGallery();
}

function openWallpaperGallery() {
    const gallery = document.getElementById('wallpaperGallery');
    gallery.classList.add('open');
    renderWallpaperGallery();
    updateGallerySelection();
}

function closeWallpaperGallery() {
    const gallery = document.getElementById('wallpaperGallery');
    gallery.classList.remove('open');
}

function renderWallpaperGallery() {
    const presetContainer = document.getElementById('presetWallpapers');
    const userContainer = document.getElementById('userWallpapers');
    const userSection = document.getElementById('userWallpaperSection');
    
    const presetWallpapers = allWallpapers.filter(w => w.is_preset);
    const userWallpapers = allWallpapers.filter(w => !w.is_preset);
    
    if (presetContainer) {
        presetContainer.innerHTML = presetWallpapers.map(wp => createWallpaperItem(wp, false)).join('');
    }
    
    if (userSection && userContainer) {
        if (userWallpapers.length === 0) {
            userSection.style.display = 'none';
        } else {
            userSection.style.display = 'block';
            userContainer.innerHTML = userWallpapers.map(wp => createWallpaperItem(wp, true)).join('');
        }
    }
}

function createWallpaperItem(wallpaper, isUser) {
    return `
        <div class="wallpaper-item" data-id="${wallpaper.id}" onclick="selectWallpaperFromGallery('${wallpaper.id}')">
            <img src="${wallpaper.thumb || wallpaper.url}" alt="${wallpaper.name || '壁纸'}">
            <div class="check-icon">
                <span class="material-icons-outlined">check</span>
            </div>
            ${isUser ? `
                <button class="delete-btn" onclick="event.stopPropagation(); deleteUserWallpaper('${wallpaper.id}')" title="删除">
                    <span class="material-icons-outlined">delete</span>
                </button>
            ` : ''}
        </div>
    `;
}

function selectWallpaperFromGallery(wallpaperId) {
    const wallpaper = allWallpapers.find(w => w.id === wallpaperId);
    if (wallpaper) selectWallpaper(wallpaper);
}

function updateGallerySelection() {
    document.querySelectorAll('.wallpaper-item').forEach(item => {
        item.classList.toggle('active', item.dataset.id === currentWallpaper?.id);
    });
}

async function handleWallpaperUpload(e) {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    
    for (const file of files) {
        if (!file.type.startsWith('image/')) {
            alert(`${file.name} 不是图片文件`);
            continue;
        }
        
        try {
            const formData = new FormData();
            formData.append('file', file);
            
            const response = await fetch(`${WALLPAPER_API_BASE}/upload`, {
                method: 'POST',
                body: formData
            });
            
            if (response.ok) {
                const data = await response.json();
                if (data.wallpaper) {
                    allWallpapers.push(data.wallpaper);
                }
            } else {
                alert(`上传 ${file.name} 失败`);
            }
        } catch (error) {
            console.error('上传壁纸失败:', error);
            alert(`上传 ${file.name} 失败`);
        }
    }
    
    renderWallpaperGallery();
    renderSlideshowSelection();
    
    if (allWallpapers.length > 0) {
        selectWallpaper(allWallpapers[allWallpapers.length - 1]);
    }
    
    e.target.value = '';
}

async function deleteUserWallpaper(wallpaperId) {
    if (!confirm('确定要删除这张壁纸吗？')) return;
    
    try {
        const response = await fetch(`${WALLPAPER_API_BASE}/${wallpaperId}`, {
            method: 'DELETE'
        });
        
        if (response.ok) {
            allWallpapers = allWallpapers.filter(w => w.id !== wallpaperId);
            
            settings.slideshowWallpapers = settings.slideshowWallpapers.filter(id => id !== wallpaperId);
            saveSettings();
            
            if (currentWallpaper?.id === wallpaperId && allWallpapers.length > 0) {
                selectWallpaper(allWallpapers[0]);
            }
            
            renderWallpaperGallery();
            renderSlideshowSelection();
            updateGallerySelection();
        } else {
            alert('删除壁纸失败');
        }
    } catch (error) {
        console.error('删除壁纸失败:', error);
        alert('删除壁纸失败');
    }
}

async function clearUserWallpapers() {
    const userWallpapers = allWallpapers.filter(w => !w.is_preset);
    
    for (const wallpaper of userWallpapers) {
        try {
            await fetch(`${WALLPAPER_API_BASE}/${wallpaper.id}`, { method: 'DELETE' });
        } catch (error) {
            console.error(`删除壁纸 ${wallpaper.id} 失败:`, error);
        }
    }
    
    allWallpapers = allWallpapers.filter(w => w.is_preset);
    settings.slideshowWallpapers = settings.slideshowWallpapers.filter(id => id.startsWith('preset-'));
    saveSettings();
    
    if (currentWallpaper?.id.startsWith('user-') && allWallpapers.length > 0) {
        selectWallpaper(allWallpapers[0]);
    }
    
    renderWallpaperGallery();
    renderSlideshowSelection();
    updateGallerySelection();
}

function exportWallpapers() {
    if (allWallpapers.length === 0) {
        alert('没有可导出的壁纸');
        return;
    }
    
    renderExportWallpaperGrid();
    document.getElementById('exportWallpaperPopup').classList.add('open');
}

function closeExportWallpaperPopup() {
    document.getElementById('exportWallpaperPopup').classList.remove('open');
}

function renderExportWallpaperGrid() {
    const grid = document.getElementById('exportWallpaperGrid');
    grid.innerHTML = allWallpapers.map(wp => `
        <div class="export-item" onclick="downloadWallpaper('${wp.url}', '${wp.name || 'wallpaper'}.jpg')">
            <img src="${wp.thumb || wp.url}" alt="${wp.name || '壁纸'}">
            <div class="export-item-overlay">
                <span class="material-icons-outlined">download</span>
            </div>
            <div class="export-item-name">${wp.name || '壁纸'}</div>
        </div>
    `).join('');
}

function downloadWallpaper(url, filename) {
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.target = '_blank';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
}

function downloadAllWallpapers() {
    if (allWallpapers.length === 0) return;
    
    alert('开始下载所有壁纸...\n\n注意：浏览器可能会阻止多个下载，请允许弹出窗口。');
    allWallpapers.forEach((wp, i) => {
        setTimeout(() => {
            downloadWallpaper(wp.url, `${wp.name || 'wallpaper'}_${i + 1}.jpg`);
        }, i * 500);
    });
}

function exportMusic() {
    if (allMusic.length === 0) {
        alert('没有可导出的音乐');
        return;
    }
    
    renderExportMusicList();
    document.getElementById('exportMusicPopup').classList.add('open');
}

function closeExportMusicPopup() {
    document.getElementById('exportMusicPopup').classList.remove('open');
}

function renderExportMusicList() {
    const list = document.getElementById('exportMusicList');
    list.innerHTML = allMusic.map(music => `
        <div class="export-music-item" onclick="downloadMusicFile('${music.url}', '${music.name}.mp3')">
            <div class="export-music-icon">
                <span class="material-icons-outlined">music_note</span>
            </div>
            <div class="export-music-info">
                <div class="export-music-name">${music.name}</div>
                <div class="export-music-artist">${music.artist || '未知艺术家'} · ${music.is_preset ? '预设' : '自定义'}</div>
            </div>
            <button class="export-music-download">下载</button>
        </div>
    `).join('');
}

function downloadMusicFile(url, filename) {
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.target = '_blank';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
}

function downloadAllMusic() {
    if (allMusic.length === 0) return;
    
    alert('开始下载所有音乐...\n\n注意：浏览器可能会阻止多个下载，请允许弹出窗口。');
    
    allMusic.forEach((music, i) => {
        setTimeout(() => {
            downloadMusicFile(music.url, `${music.name}.mp3`);
        }, i * 500);
    });
}

// ========== 键盘快捷键 ==========

document.addEventListener('keydown', (e) => {
    if (document.getElementById('wallpaperGallery')?.classList.contains('open')) {
        if (e.key === 'Escape') closeWallpaperGallery();
        return;
    }
    
    if (document.getElementById('musicLibrary')?.classList.contains('open')) {
        if (e.key === 'Escape') closeMusicLibrary();
        return;
    }
    
    if (document.getElementById('alarmPopup')?.classList.contains('active')) {
        if (e.key === 'Escape') dismissAlarm();
        return;
    }
    
    switch(e.key) {
        case 'ArrowLeft':
            prevWallpaper();
            break;
        case 'ArrowRight':
            nextWallpaper();
            break;
        case 'f':
        case 'F':
            toggleFullscreen();
            break;
        case 'Escape':
            if (document.getElementById('settingsPanel')?.classList.contains('open')) {
                toggleSettings();
            }
            break;
        case ' ':
            e.preventDefault();
            togglePlay();
            break;
    }
});
