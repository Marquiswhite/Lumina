"""
API 路由
"""
from app.api.flashcard import router as flashcard_router
from app.api.wallpaper import router as wallpaper_router
from app.api.music import router as music_router

__all__ = ["flashcard_router", "wallpaper_router", "music_router"]
