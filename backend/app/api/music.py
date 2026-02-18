"""
音乐管理 API
"""
from fastapi import APIRouter, UploadFile, File, HTTPException
from fastapi.responses import FileResponse
from pydantic import BaseModel
from typing import List, Optional
import os
import uuid
import json
from datetime import datetime

router = APIRouter(prefix="/api/music", tags=["music"])

# 音乐存储目录
MUSIC_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(__file__))), "data", "music")
PRESET_DIR = os.path.join(MUSIC_DIR, "presets")
USER_DIR = os.path.join(MUSIC_DIR, "user")
SETTINGS_FILE = os.path.join(MUSIC_DIR, "settings.json")

# 确保目录存在
os.makedirs(PRESET_DIR, exist_ok=True)
os.makedirs(USER_DIR, exist_ok=True)


class MusicInfo(BaseModel):
    id: str
    name: str
    artist: Optional[str] = None
    url: str
    duration: Optional[int] = None  # 秒
    is_preset: bool = False
    created_at: Optional[str] = None


class MusicSettings(BaseModel):
    current_track_id: Optional[str] = None
    volume: float = 0.5  # 0-1
    is_playing: bool = False
    loop_mode: str = "none"  # none, single, all


def load_settings() -> MusicSettings:
    """加载音乐设置"""
    if os.path.exists(SETTINGS_FILE):
        try:
            with open(SETTINGS_FILE, 'r', encoding='utf-8') as f:
                data = json.load(f)
                return MusicSettings(**data)
        except:
            pass
    return MusicSettings()


def save_settings(settings: MusicSettings):
    """保存音乐设置"""
    with open(SETTINGS_FILE, 'w', encoding='utf-8') as f:
        json.dump(settings.dict(), f, ensure_ascii=False, indent=2)


def get_music_list():
    """获取所有音乐列表"""
    music_list = []
    
    # 获取预设音乐
    if os.path.exists(PRESET_DIR):
        for filename in sorted(os.listdir(PRESET_DIR)):
            if filename.lower().endswith(('.mp3', '.wav', '.m4a', '.ogg', '.flac')):
                file_id = filename.rsplit('.', 1)[0]
                name = file_id.replace('-', ' ').replace('_', ' ')
                
                # 尝试从文件名解析艺术家 (格式: 艺术家-歌名)
                artist = None
                if '-' in name:
                    parts = name.split('-', 1)
                    if len(parts) == 2:
                        artist = parts[0].strip()
                        name = parts[1].strip()
                
                music_list.append({
                    "id": f"preset-{file_id}",
                    "name": name,
                    "artist": artist,
                    "url": f"/api/music/file/preset/{filename}",
                    "is_preset": True
                })
    
    # 获取用户音乐
    if os.path.exists(USER_DIR):
        for filename in sorted(os.listdir(USER_DIR)):
            if filename.lower().endswith(('.mp3', '.wav', '.m4a', '.ogg', '.flac')):
                file_id = filename.rsplit('.', 1)[0]
                file_path = os.path.join(USER_DIR, filename)
                created_at = datetime.fromtimestamp(os.path.getctime(file_path)).isoformat()
                
                name = file_id.replace('-', ' ').replace('_', ' ')
                artist = None
                if '-' in name:
                    parts = name.split('-', 1)
                    if len(parts) == 2:
                        artist = parts[0].strip()
                        name = parts[1].strip()
                
                music_list.append({
                    "id": f"user-{file_id}",
                    "name": name,
                    "artist": artist,
                    "url": f"/api/music/file/user/{filename}",
                    "is_preset": False,
                    "created_at": created_at
                })
    
    return music_list


@router.get("/list")
async def list_music():
    """获取所有音乐列表"""
    music_list = get_music_list()
    settings = load_settings()
    
    return {
        "music": music_list,
        "current_track_id": settings.current_track_id,
        "volume": settings.volume,
        "is_playing": settings.is_playing,
        "loop_mode": settings.loop_mode
    }


@router.get("/settings")
async def get_music_settings():
    """获取音乐设置"""
    settings = load_settings()
    return settings.dict()


@router.post("/settings")
async def update_music_settings(settings: MusicSettings):
    """更新音乐设置"""
    save_settings(settings)
    return {"success": True, "message": "设置已保存"}


@router.post("/upload")
async def upload_music(file: UploadFile = File(...)):
    """上传音乐"""
    # 验证文件类型
    allowed_types = ['audio/mpeg', 'audio/wav', 'audio/mp4', 'audio/ogg', 'audio/flac']
    if not file.content_type or file.content_type not in allowed_types:
        # 检查文件扩展名
        file_ext = file.filename.rsplit('.', 1)[-1].lower() if '.' in file.filename else ''
        if file_ext not in ['mp3', 'wav', 'm4a', 'ogg', 'flac']:
            raise HTTPException(status_code=400, detail="请上传音频文件 (mp3, wav, m4a, ogg, flac)")
    
    # 生成唯一文件名
    file_ext = file.filename.rsplit('.', 1)[-1] if '.' in file.filename else 'mp3'
    file_id = str(uuid.uuid4())[:8]
    filename = f"{file_id}.{file_ext}"
    file_path = os.path.join(USER_DIR, filename)
    
    # 保存文件
    with open(file_path, 'wb') as f:
        content = await file.read()
        f.write(content)
    
    # 解析名称
    name = file.filename.rsplit('.', 1)[0]
    artist = None
    if '-' in name:
        parts = name.split('-', 1)
        if len(parts) == 2:
            artist = parts[0].strip()
            name = parts[1].strip()
    
    return {
        "success": True,
        "music": {
            "id": f"user-{file_id}",
            "name": name,
            "artist": artist,
            "url": f"/api/music/file/user/{filename}",
            "is_preset": False,
            "created_at": datetime.now().isoformat()
        }
    }


@router.get("/file/{type}/{filename}")
async def get_music_file(type: str, filename: str):
    """获取音乐文件"""
    if type == "preset":
        file_path = os.path.join(PRESET_DIR, filename)
    elif type == "user":
        file_path = os.path.join(USER_DIR, filename)
    else:
        raise HTTPException(status_code=400, detail="无效的音乐类型")
    
    if not os.path.exists(file_path):
        raise HTTPException(status_code=404, detail="音乐不存在")
    
    return FileResponse(file_path, media_type="audio/mpeg")


@router.delete("/{music_id}")
async def delete_music(music_id: str):
    """删除音乐"""
    if not music_id.startswith("user-"):
        raise HTTPException(status_code=400, detail="预设音乐不能删除")
    
    file_id = music_id.replace("user-", "")
    
    # 查找并删除文件
    for filename in os.listdir(USER_DIR):
        if filename.startswith(file_id):
            file_path = os.path.join(USER_DIR, filename)
            os.remove(file_path)
            return {"success": True, "message": "音乐已删除"}
    
    raise HTTPException(status_code=404, detail="音乐不存在")


@router.post("/init-presets")
async def init_preset_music():
    """初始化预设音乐（下载默认音乐）"""
    import urllib.request
    
    preset_urls = [
        ("piano-sunrise", "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3"),
        ("guitar-sunset", "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-2.mp3"),
        ("calm-rain", "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-3.mp3"),
        ("ocean-waves", "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-4.mp3"),
        ("forest-birds", "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-5.mp3"),
    ]
    
    downloaded = []
    for name, url in preset_urls:
        try:
            file_path = os.path.join(PRESET_DIR, f"{name}.mp3")
            if not os.path.exists(file_path):
                urllib.request.urlretrieve(url, file_path)
                downloaded.append(name)
        except Exception as e:
            print(f"下载音乐 {name} 失败: {e}")
    
    return {
        "success": True,
        "downloaded": downloaded,
        "message": f"已下载 {len(downloaded)} 首预设音乐"
    }
