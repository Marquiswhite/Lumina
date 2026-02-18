"""
闪卡数据模型
"""
from sqlalchemy import Column, Integer, String, Text, DateTime, ForeignKey, Float
from sqlalchemy.orm import relationship
from datetime import datetime, timedelta
from app.core.database import Base


class FlashcardDeck(Base):
    """闪卡组模型"""
    __tablename__ = "flashcard_decks"

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    name = Column(String(100), nullable=False, comment="闪卡组名称")
    description = Column(Text, nullable=True, comment="闪卡组描述")
    color = Column(String(20), default="#4F46E5", comment="颜色标签")
    created_at = Column(DateTime, default=datetime.now, comment="创建时间")
    updated_at = Column(DateTime, default=datetime.now, onupdate=datetime.now, comment="更新时间")

    # 关联闪卡
    flashcards = relationship("Flashcard", back_populates="deck", cascade="all, delete-orphan")

    def __repr__(self):
        return f"<FlashcardDeck(id={self.id}, name='{self.name}')>"


class Flashcard(Base):
    """闪卡模型"""
    __tablename__ = "flashcards"

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    deck_id = Column(Integer, ForeignKey("flashcard_decks.id", ondelete="CASCADE"), nullable=False, comment="所属闪卡组ID")
    front = Column(Text, nullable=False, comment="正面内容（问题）")
    back = Column(Text, nullable=False, comment="背面内容（答案）")
    tags = Column(String(255), nullable=True, comment="标签，逗号分隔")
    created_at = Column(DateTime, default=datetime.now, comment="创建时间")
    updated_at = Column(DateTime, default=datetime.now, onupdate=datetime.now, comment="更新时间")
    
    # 间隔重复算法相关字段
    ease_factor = Column(Float, default=2.5, comment="难度因子，初始2.5")
    interval = Column(Integer, default=0, comment="复习间隔（天）")
    repetitions = Column(Integer, default=0, comment="连续正确次数")
    next_review = Column(DateTime, default=datetime.now, comment="下次复习时间")
    last_review = Column(DateTime, nullable=True, comment="上次复习时间")
    
    # 统计字段
    total_reviews = Column(Integer, default=0, comment="总复习次数")
    correct_reviews = Column(Integer, default=0, comment="正确次数")
    wrong_reviews = Column(Integer, default=0, comment="错误次数")
    
    # 错题本相关字段
    in_wrong_book = Column(Integer, default=0, comment="是否在错题本中: 0=否, 1=是")
    wrong_count = Column(Integer, default=0, comment="累计忘记次数")
    consecutive_correct = Column(Integer, default=0, comment="连续答对次数（错题本中）")

    # 关联闪卡组
    deck = relationship("FlashcardDeck", back_populates="flashcards")

    def __repr__(self):
        return f"<Flashcard(id={self.id}, front='{self.front[:20]}...')>"
    
    def calculate_next_review(self, quality: int):
        """
        根据复习质量计算下次复习时间
        使用简化的 SM-2 算法
        
        quality: 复习质量
            - 0: 忘记 (完全不记得)
            - 1: 模糊 (有些印象但不完全)
            - 2: 记得 (完全正确)
        
        计分系统:
            - 忘记: 重置间隔，难度因子降低
            - 模糊: 间隔缩短，难度因子略微降低
            - 记得: 正常增加间隔，难度因子提高
        
        错题本逻辑:
            - 忘记: 加入错题本，重置连续答对次数
            - 模糊: 不影响错题本状态
            - 记得: 在错题本中时，连续答对次数+1，达到3次则移出错题本
        """
        now = datetime.now()
        
        if quality == 0:  # 忘记
            # 重置间隔，难度因子降低
            self.interval = 1  # 明天再复习
            self.repetitions = 0
            self.ease_factor = max(1.3, self.ease_factor - 0.2)
            self.wrong_reviews += 1
            
            # 错题本逻辑：加入错题本
            self.in_wrong_book = 1
            self.wrong_count += 1
            self.consecutive_correct = 0
            
        elif quality == 1:  # 模糊
            # 间隔缩短，难度因子略微降低
            if self.repetitions == 0:
                self.interval = 1
            elif self.repetitions == 1:
                self.interval = 3
            else:
                self.interval = max(1, int(self.interval * 0.5))  # 间隔减半
            
            self.repetitions = max(0, self.repetitions - 1)
            self.ease_factor = max(1.3, self.ease_factor - 0.1)
            self.wrong_reviews += 1
            
            # 错题本逻辑：模糊时重置连续答对次数
            if self.in_wrong_book == 1:
                self.consecutive_correct = 0
            
        else:  # 记得 (quality == 2)
            # 正常增加间隔
            if self.repetitions == 0:
                self.interval = 1
            elif self.repetitions == 1:
                self.interval = 3
            elif self.repetitions == 2:
                self.interval = 7
            else:
                self.interval = int(self.interval * self.ease_factor)
            
            self.repetitions += 1
            self.ease_factor = min(3.0, self.ease_factor + 0.1)
            self.correct_reviews += 1
            
            # 错题本逻辑：连续答对3次则移出错题本
            if self.in_wrong_book == 1:
                self.consecutive_correct += 1
                if self.consecutive_correct >= 3:
                    self.in_wrong_book = 0
                    self.consecutive_correct = 0
        
        # 更新下次复习时间
        self.next_review = now + timedelta(days=self.interval)
        self.last_review = now
        self.total_reviews += 1
        
        return self.next_review
    
    def get_score(self) -> int:
        """获取闪卡得分（正确率）"""
        if self.total_reviews == 0:
            return 0
        return int((self.correct_reviews / self.total_reviews) * 100)
