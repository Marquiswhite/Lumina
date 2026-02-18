"""
壁纸管理 API
"""
from fastapi import APIRouter, UploadFile, File, HTTPException, Form
from fastapi.responses import FileResponse
from pydantic import BaseModel
from typing import List, Optional
import os
import uuid
import json
import shutil
from datetime import datetime

router = APIRouter(prefix="/api/wallpapers", tags=["wallpapers"])

# 壁纸存储目录
WALLPAPER_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(__file__))), "data", "wallpapers")
PRESET_DIR = os.path.join(WALLPAPER_DIR, "presets")
USER_DIR = os.path.join(WALLPAPER_DIR, "user")
SETTINGS_FILE = os.path.join(WALLPAPER_DIR, "settings.json")

# 确保目录存在
os.makedirs(PRESET_DIR, exist_ok=True)
os.makedirs(USER_DIR, exist_ok=True)


class WallpaperInfo(BaseModel):
    id: str
    name: str
    url: str
    thumb: Optional[str] = None
    is_preset: bool = False
    created_at: Optional[str] = None


class SlideshowSettings(BaseModel):
    mode: str = "off"  # off, sequence, random
    interval: int = 30  # seconds
    selected_wallpapers: List[str] = []


class WallpaperSettings(BaseModel):
    current_wallpaper_id: Optional[str] = None
    slideshow: SlideshowSettings = SlideshowSettings()


def load_settings() -> WallpaperSettings:
    """加载壁纸设置"""
    if os.path.exists(SETTINGS_FILE):
        try:
            with open(SETTINGS_FILE, 'r', encoding='utf-8') as f:
                data = json.load(f)
                return WallpaperSettings(**data)
        except:
            pass
    return WallpaperSettings()


def save_settings(settings: WallpaperSettings):
    """保存壁纸设置"""
    with open(SETTINGS_FILE, 'w', encoding='utf-8') as f:
        json.dump(settings.dict(), f, ensure_ascii=False, indent=2)


def get_wallpaper_list():
    """获取所有壁纸列表"""
    wallpapers = []
    
    # 获取预设壁纸
    if os.path.exists(PRESET_DIR):
        for filename in os.listdir(PRESET_DIR):
            if filename.lower().endswith(('.jpg', '.jpeg', '.png', '.webp')):
                file_id = filename.rsplit('.', 1)[0]
                wallpapers.append({
                    "id": f"preset-{file_id}",
                    "name": file_id.replace('-', ' ').replace('_', ' '),
                    "url": f"/api/wallpapers/file/preset/{filename}",
                    "thumb": f"/api/wallpapers/file/preset/{filename}",
                    "is_preset": True
                })
    
    # 获取用户壁纸
    if os.path.exists(USER_DIR):
        for filename in os.listdir(USER_DIR):
            if filename.lower().endswith(('.jpg', '.jpeg', '.png', '.webp')):
                file_id = filename.rsplit('.', 1)[0]
                file_path = os.path.join(USER_DIR, filename)
                created_at = datetime.fromtimestamp(os.path.getctime(file_path)).isoformat()
                wallpapers.append({
                    "id": f"user-{file_id}",
                    "name": file_id.replace('-', ' ').replace('_', ' '),
                    "url": f"/api/wallpapers/file/user/{filename}",
                    "thumb": f"/api/wallpapers/file/user/{filename}",
                    "is_preset": False,
                    "created_at": created_at
                })
    
    return wallpapers


@router.get("/list")
async def list_wallpapers():
    """获取所有壁纸列表"""
    wallpapers = get_wallpaper_list()
    settings = load_settings()
    
    return {
        "wallpapers": wallpapers,
        "current_wallpaper_id": settings.current_wallpaper_id,
        "slideshow": settings.slideshow.dict()
    }


@router.get("/settings")
async def get_wallpaper_settings():
    """获取壁纸设置"""
    settings = load_settings()
    return settings.dict()


@router.post("/settings")
async def update_wallpaper_settings(settings: WallpaperSettings):
    """更新壁纸设置"""
    save_settings(settings)
    return {"success": True, "message": "设置已保存"}


@router.post("/upload")
async def upload_wallpaper(file: UploadFile = File(...)):
    """上传壁纸"""
    # 验证文件类型
    if not file.content_type or not file.content_type.startswith('image/'):
        raise HTTPException(status_code=400, detail="请上传图片文件")
    
    # 生成唯一文件名
    file_ext = file.filename.rsplit('.', 1)[-1] if '.' in file.filename else 'jpg'
    file_id = str(uuid.uuid4())[:8]
    filename = f"{file_id}.{file_ext}"
    file_path = os.path.join(USER_DIR, filename)
    
    # 保存文件
    with open(file_path, 'wb') as f:
        content = await file.read()
        f.write(content)
    
    return {
        "success": True,
        "wallpaper": {
            "id": f"user-{file_id}",
            "name": file.filename.rsplit('.', 1)[0],
            "url": f"/api/wallpapers/file/user/{filename}",
            "thumb": f"/api/wallpapers/file/user/{filename}",
            "is_preset": False,
            "created_at": datetime.now().isoformat()
        }
    }


@router.get("/file/{type}/{filename}")
async def get_wallpaper_file(type: str, filename: str):
    """获取壁纸文件"""
    if type == "preset":
        file_path = os.path.join(PRESET_DIR, filename)
    elif type == "user":
        file_path = os.path.join(USER_DIR, filename)
    else:
        raise HTTPException(status_code=400, detail="无效的壁纸类型")
    
    if not os.path.exists(file_path):
        raise HTTPException(status_code=404, detail="壁纸不存在")
    
    return FileResponse(file_path)


@router.delete("/{wallpaper_id}")
async def delete_wallpaper(wallpaper_id: str):
    """删除壁纸"""
    if not wallpaper_id.startswith("user-"):
        raise HTTPException(status_code=400, detail="预设壁纸不能删除")
    
    file_id = wallpaper_id.replace("user-", "")
    
    # 查找并删除文件
    for filename in os.listdir(USER_DIR):
        if filename.startswith(file_id):
            file_path = os.path.join(USER_DIR, filename)
            os.remove(file_path)
            return {"success": True, "message": "壁纸已删除"}
    
    raise HTTPException(status_code=404, detail="壁纸不存在")


@router.post("/init-presets")
async def init_preset_wallpapers():
    """初始化预设壁纸（下载默认壁纸）"""
    import urllib.request
    
    preset_urls = [
        ("mountain-sunrise", "https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=1920&q=80"),
        ("misty-valley", "https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?w=1920&q=80"),
        ("forest-sunlight", "https://images.unsplash.com/photo-1441974231531-c6227db76b6e?w=1920&q=80"),
        ("coastal-sunset", "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=1920&q=80"),
        ("snowy-stars", "https://images.unsplash.com/photo-1519681393784-d120267933ba?w=1920&q=80"),
        ("mountain-clouds", "https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?w=1920&q=80"),
        ("ocean-waves", "https://images.unsplash.com/photo-1505144808419-1957a94ca61e?w=1920&q=80"),
        ("sea-sunset", "https://images.unsplash.com/photo-1518837695005-2083093ee35b?w=1920&q=80"),
    ]
    
    downloaded = []
    for name, url in preset_urls:
        try:
            file_path = os.path.join(PRESET_DIR, f"{name}.jpg")
            if not os.path.exists(file_path):
                urllib.request.urlretrieve(url, file_path)
                downloaded.append(name)
        except Exception as e:
            print(f"下载壁纸 {name} 失败: {e}")
    
    return {
        "success": True,
        "downloaded": downloaded,
        "message": f"已下载 {len(downloaded)} 张预设壁纸"
    }
