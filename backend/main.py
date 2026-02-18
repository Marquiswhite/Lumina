"""
知识库系统 - FastAPI 后端服务
"""
from fastapi import FastAPI, Request
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse, JSONResponse
from fastapi.middleware.cors import CORSMiddleware
import os
import sys

# 添加项目根目录到 Python 路径
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from app.core.database import init_db
from app.api.flashcard import router as flashcard_router
from app.api.wallpaper import router as wallpaper_router
from app.api.music import router as music_router

app = FastAPI(
    title="知识库系统",
    description="一个功能完善的知识库系统，包含闪卡、专注、文献、笔记、题库五大模块",
    version="1.0.0"
)

# 配置 CORS（跨域资源共享）
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# 获取前端静态文件目录
frontend_dir = os.path.join(os.path.dirname(os.path.dirname(__file__)), "frontend")

# 初始化数据库
@app.on_event("startup")
async def startup_event():
    """应用启动时初始化数据库"""
    init_db()
    print("数据库初始化完成")

# 挂载静态文件目录 - 必须在路由之前
css_dir = os.path.join(frontend_dir, "css")
if os.path.exists(css_dir):
    app.mount("/css", StaticFiles(directory=css_dir), name="css")

js_dir = os.path.join(frontend_dir, "js")
if os.path.exists(js_dir):
    app.mount("/js", StaticFiles(directory=js_dir), name="js")

if os.path.exists(os.path.join(frontend_dir, "assets")):
    app.mount("/assets", StaticFiles(directory=os.path.join(frontend_dir, "assets")), name="assets")

# 注册 API 路由 - 必须在 catch-all 路由之前
app.include_router(flashcard_router)
app.include_router(wallpaper_router)
app.include_router(music_router)

# 简单的 API 路由
@app.get("/api/health")
async def health_check():
    """健康检查接口"""
    return {"status": "ok", "message": "服务运行正常"}

@app.get("/api/modules")
async def get_modules():
    """获取系统模块列表"""
    return {
        "modules": [
            {"id": "flashcard", "name": "闪卡", "icon": "card", "description": "智能记忆卡片"},
            {"id": "focus", "name": "专注", "icon": "timer", "description": "专注计时器"},
            {"id": "literature", "name": "文献", "icon": "book", "description": "文献管理"},
            {"id": "notes", "name": "笔记", "icon": "edit", "description": "Markdown笔记"},
            {"id": "questions", "name": "题库", "icon": "quiz", "description": "智能题库"},
        ]
    }

# 前端页面路由 - catch-all 路由必须放在最后
@app.get("/{full_path:path}", include_in_schema=False)
async def serve_frontend(full_path: str):
    """服务前端页面"""
    # 如果是 API 路径，返回 404（不应该到达这里）
    if full_path.startswith("api/"):
        return JSONResponse(
            status_code=404,
            content={"detail": "API endpoint not found"}
        )
    
    # 如果请求的是 HTML 文件，直接返回该文件
    if full_path.endswith('.html'):
        file_path = os.path.join(frontend_dir, full_path)
        if os.path.exists(file_path):
            return FileResponse(file_path)
    
    # 如果请求的是根路径或没有扩展名的路径，返回 index.html
    if full_path == '' or '.' not in full_path.split('/')[-1]:
        index_path = os.path.join(frontend_dir, "index.html")
        if os.path.exists(index_path):
            return FileResponse(index_path)
    
    # 尝试返回请求的文件
    file_path = os.path.join(frontend_dir, full_path)
    if os.path.exists(file_path) and os.path.isfile(file_path):
        return FileResponse(file_path)
    
    # 其他情况返回 index.html (SPA 路由支持)
    index_path = os.path.join(frontend_dir, "index.html")
    if os.path.exists(index_path):
        return FileResponse(index_path)
    
    return {"error": "File not found"}


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
