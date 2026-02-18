"""
闪卡 Pydantic 数据模型（用于API请求和响应）
"""
from pydantic import BaseModel, Field
from typing import Optional, List
from datetime import datetime


# ==================== 闪卡组 Schemas ====================

class FlashcardDeckBase(BaseModel):
    """闪卡组基础模型"""
    name: str = Field(..., min_length=1, max_length=100, description="闪卡组名称")
    description: Optional[str] = Field(None, description="闪卡组描述")
    color: str = Field(default="#4F46E5", description="颜色标签")


class FlashcardDeckCreate(FlashcardDeckBase):
    """创建闪卡组请求模型"""
    pass


class FlashcardDeckUpdate(BaseModel):
    """更新闪卡组请求模型"""
    name: Optional[str] = Field(None, min_length=1, max_length=100, description="闪卡组名称")
    description: Optional[str] = Field(None, description="闪卡组描述")
    color: Optional[str] = Field(None, description="颜色标签")


class FlashcardDeckResponse(FlashcardDeckBase):
    """闪卡组响应模型"""
    id: int
    created_at: datetime
    updated_at: datetime
    flashcard_count: int = Field(default=0, description="闪卡数量")

    class Config:
        from_attributes = True


class FlashcardDeckListResponse(BaseModel):
    """闪卡组列表响应模型"""
    total: int
    items: List[FlashcardDeckResponse]


# ==================== 闪卡 Schemas ====================

class FlashcardBase(BaseModel):
    """闪卡基础模型"""
    front: str = Field(..., min_length=1, description="正面内容（问题）")
    back: str = Field(..., min_length=1, description="背面内容（答案）")
    tags: Optional[str] = Field(None, description="标签，逗号分隔")


class FlashcardCreate(FlashcardBase):
    """创建闪卡请求模型"""
    deck_id: int = Field(..., description="所属闪卡组ID")
    # 支持同时创建闪卡组
    new_deck_name: Optional[str] = Field(None, description="新闪卡组名称（如果需要同时创建）")
    new_deck_description: Optional[str] = Field(None, description="新闪卡组描述")
    new_deck_color: Optional[str] = Field(None, description="新闪卡组颜色")


class FlashcardUpdate(BaseModel):
    """更新闪卡请求模型"""
    front: Optional[str] = Field(None, min_length=1, description="正面内容")
    back: Optional[str] = Field(None, min_length=1, description="背面内容")
    tags: Optional[str] = Field(None, description="标签")
    deck_id: Optional[int] = Field(None, description="移动到其他闪卡组")


class FlashcardResponse(FlashcardBase):
    """闪卡响应模型"""
    id: int
    deck_id: int
    created_at: datetime
    updated_at: datetime
    # 复习相关字段
    ease_factor: float = Field(default=2.5, description="难度因子")
    interval: int = Field(default=0, description="复习间隔（天）")
    repetitions: int = Field(default=0, description="连续正确次数")
    next_review: datetime = Field(default_factory=datetime.now, description="下次复习时间")
    last_review: Optional[datetime] = Field(None, description="上次复习时间")
    total_reviews: int = Field(default=0, description="总复习次数")
    correct_reviews: int = Field(default=0, description="正确次数")
    wrong_reviews: int = Field(default=0, description="错误次数")
    # 错题本相关字段
    in_wrong_book: int = Field(default=0, description="是否在错题本中: 0=否, 1=是")
    wrong_count: int = Field(default=0, description="累计忘记次数")
    consecutive_correct: int = Field(default=0, description="连续答对次数（错题本中）")

    class Config:
        from_attributes = True


class FlashcardListResponse(BaseModel):
    """闪卡列表响应模型"""
    total: int
    items: List[FlashcardResponse]


# ==================== 复习相关 Schemas ====================

class ReviewRequest(BaseModel):
    """复习请求模型"""
    quality: int = Field(..., ge=0, le=2, description="复习质量: 0=忘记, 1=模糊, 2=记得")


class ReviewResponse(BaseModel):
    """复习响应模型"""
    id: int
    front: str
    back: str
    deck_id: int
    deck_name: str
    # 更新后的复习信息
    ease_factor: float
    interval: int
    next_review: datetime
    total_reviews: int
    score: int = Field(description="正确率百分比")
    # 错题本相关
    in_wrong_book: int = Field(default=0, description="是否在错题本中")
    consecutive_correct: int = Field(default=0, description="连续答对次数")


class TodayReviewStats(BaseModel):
    """今日复习统计"""
    total_due: int = Field(description="今日待复习数量")
    completed: int = Field(default=0, description="已完成数量")
    remaining: int = Field(default=0, description="剩余数量")
    correct_count: int = Field(default=0, description="记得次数")
    fuzzy_count: int = Field(default=0, description="模糊次数")
    forgot_count: int = Field(default=0, description="忘记次数")


class TodayReviewResponse(BaseModel):
    """今日复习响应模型"""
    stats: TodayReviewStats
    cards: List[FlashcardResponse]


# ==================== 闪卡组详情（包含闪卡列表）====================

class FlashcardDeckDetail(FlashcardDeckResponse):
    """闪卡组详情模型（包含闪卡列表）"""
    flashcards: List[FlashcardResponse] = []


# ==================== 错题本 Schemas ====================

class WrongBookStats(BaseModel):
    """错题本统计"""
    total_wrong: int = Field(description="错题总数")
    total_reviews: int = Field(default=0, description="错题复习次数")


class WrongBookResponse(BaseModel):
    """错题本响应模型"""
    stats: WrongBookStats
    cards: List[FlashcardResponse]
