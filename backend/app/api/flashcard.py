"""
闪卡 API 路由
"""
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from sqlalchemy import and_
from typing import Optional
from datetime import datetime, timedelta
from app.core.database import get_db
from app.models.flashcard import FlashcardDeck, Flashcard
from app.schemas.flashcard import (
    FlashcardDeckCreate,
    FlashcardDeckUpdate,
    FlashcardDeckResponse,
    FlashcardDeckListResponse,
    FlashcardDeckDetail,
    FlashcardCreate,
    FlashcardUpdate,
    FlashcardResponse,
    FlashcardListResponse,
    ReviewRequest,
    ReviewResponse,
    TodayReviewStats,
    TodayReviewResponse,
    WrongBookStats,
    WrongBookResponse,
)

router = APIRouter(prefix="/api/flashcard", tags=["闪卡管理"])


# ==================== 闪卡组 API ====================

@router.post("/decks", response_model=FlashcardDeckResponse, status_code=status.HTTP_201_CREATED)
def create_deck(deck_data: FlashcardDeckCreate, db: Session = Depends(get_db)):
    """创建闪卡组"""
    # 检查是否已存在同名闪卡组
    existing = db.query(FlashcardDeck).filter(FlashcardDeck.name == deck_data.name).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"闪卡组 '{deck_data.name}' 已存在"
        )

    deck = FlashcardDeck(
        name=deck_data.name,
        description=deck_data.description,
        color=deck_data.color
    )
    db.add(deck)
    db.commit()
    db.refresh(deck)

    return FlashcardDeckResponse(
        id=deck.id,
        name=deck.name,
        description=deck.description,
        color=deck.color,
        created_at=deck.created_at,
        updated_at=deck.updated_at,
        flashcard_count=0
    )


@router.get("/decks", response_model=FlashcardDeckListResponse)
def list_decks(skip: int = 0, limit: int = 100, db: Session = Depends(get_db)):
    """获取闪卡组列表"""
    total = db.query(FlashcardDeck).count()
    decks = db.query(FlashcardDeck).order_by(FlashcardDeck.created_at.desc()).offset(skip).limit(limit).all()

    items = []
    for deck in decks:
        count = db.query(Flashcard).filter(Flashcard.deck_id == deck.id).count()
        items.append(FlashcardDeckResponse(
            id=deck.id,
            name=deck.name,
            description=deck.description,
            color=deck.color,
            created_at=deck.created_at,
            updated_at=deck.updated_at,
            flashcard_count=count
        ))

    return FlashcardDeckListResponse(total=total, items=items)


@router.get("/decks/{deck_id}", response_model=FlashcardDeckDetail)
def get_deck(deck_id: int, db: Session = Depends(get_db)):
    """获取单个闪卡组详情"""
    deck = db.query(FlashcardDeck).filter(FlashcardDeck.id == deck_id).first()
    if not deck:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"闪卡组 ID {deck_id} 不存在"
        )

    flashcards = db.query(Flashcard).filter(Flashcard.deck_id == deck_id).all()
    count = len(flashcards)

    return FlashcardDeckDetail(
        id=deck.id,
        name=deck.name,
        description=deck.description,
        color=deck.color,
        created_at=deck.created_at,
        updated_at=deck.updated_at,
        flashcard_count=count,
        flashcards=[FlashcardResponse.model_validate(f) for f in flashcards]
    )


@router.put("/decks/{deck_id}", response_model=FlashcardDeckResponse)
def update_deck(deck_id: int, deck_data: FlashcardDeckUpdate, db: Session = Depends(get_db)):
    """更新闪卡组"""
    deck = db.query(FlashcardDeck).filter(FlashcardDeck.id == deck_id).first()
    if not deck:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"闪卡组 ID {deck_id} 不存在"
        )

    # 更新字段
    if deck_data.name is not None:
        # 检查新名称是否已被使用
        existing = db.query(FlashcardDeck).filter(
            FlashcardDeck.name == deck_data.name,
            FlashcardDeck.id != deck_id
        ).first()
        if existing:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"闪卡组名称 '{deck_data.name}' 已被使用"
            )
        deck.name = deck_data.name

    if deck_data.description is not None:
        deck.description = deck_data.description
    if deck_data.color is not None:
        deck.color = deck_data.color

    db.commit()
    db.refresh(deck)

    count = db.query(Flashcard).filter(Flashcard.deck_id == deck.id).count()

    return FlashcardDeckResponse(
        id=deck.id,
        name=deck.name,
        description=deck.description,
        color=deck.color,
        created_at=deck.created_at,
        updated_at=deck.updated_at,
        flashcard_count=count
    )


@router.delete("/decks/{deck_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_deck(deck_id: int, db: Session = Depends(get_db)):
    """删除闪卡组（同时删除组内所有闪卡）"""
    deck = db.query(FlashcardDeck).filter(FlashcardDeck.id == deck_id).first()
    if not deck:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"闪卡组 ID {deck_id} 不存在"
        )

    db.delete(deck)
    db.commit()
    return None


# ==================== 闪卡 API ====================

@router.post("/cards", response_model=FlashcardResponse, status_code=status.HTTP_201_CREATED)
def create_card(card_data: FlashcardCreate, db: Session = Depends(get_db)):
    """创建闪卡（支持同时创建闪卡组）"""
    deck_id = card_data.deck_id

    # 如果需要同时创建闪卡组
    if card_data.new_deck_name:
        # 检查是否已存在同名闪卡组
        existing = db.query(FlashcardDeck).filter(FlashcardDeck.name == card_data.new_deck_name).first()
        if existing:
            # 使用已存在的闪卡组
            deck_id = existing.id
        else:
            # 创建新闪卡组
            new_deck = FlashcardDeck(
                name=card_data.new_deck_name,
                description=card_data.new_deck_description,
                color=card_data.new_deck_color or "#4F46E5"
            )
            db.add(new_deck)
            db.commit()
            db.refresh(new_deck)
            deck_id = new_deck.id

    # 验证闪卡组是否存在
    deck = db.query(FlashcardDeck).filter(FlashcardDeck.id == deck_id).first()
    if not deck:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"闪卡组 ID {deck_id} 不存在"
        )

    # 创建闪卡
    card = Flashcard(
        deck_id=deck_id,
        front=card_data.front,
        back=card_data.back,
        tags=card_data.tags
    )
    db.add(card)
    db.commit()
    db.refresh(card)

    return FlashcardResponse.model_validate(card)


@router.get("/cards", response_model=FlashcardListResponse)
def list_cards(deck_id: Optional[int] = None, skip: int = 0, limit: int = 100, db: Session = Depends(get_db)):
    """获取闪卡列表（可按闪卡组筛选）"""
    query = db.query(Flashcard)

    if deck_id:
        query = query.filter(Flashcard.deck_id == deck_id)

    total = query.count()
    cards = query.order_by(Flashcard.created_at.desc()).offset(skip).limit(limit).all()

    return FlashcardListResponse(
        total=total,
        items=[FlashcardResponse.model_validate(c) for c in cards]
    )


@router.get("/cards/{card_id}", response_model=FlashcardResponse)
def get_card(card_id: int, db: Session = Depends(get_db)):
    """获取单个闪卡详情"""
    card = db.query(Flashcard).filter(Flashcard.id == card_id).first()
    if not card:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"闪卡 ID {card_id} 不存在"
        )

    return FlashcardResponse.model_validate(card)


@router.put("/cards/{card_id}", response_model=FlashcardResponse)
def update_card(card_id: int, card_data: FlashcardUpdate, db: Session = Depends(get_db)):
    """更新闪卡"""
    card = db.query(Flashcard).filter(Flashcard.id == card_id).first()
    if not card:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"闪卡 ID {card_id} 不存在"
        )

    # 更新字段
    if card_data.front is not None:
        card.front = card_data.front
    if card_data.back is not None:
        card.back = card_data.back
    if card_data.tags is not None:
        card.tags = card_data.tags
    if card_data.deck_id is not None:
        # 验证新闪卡组是否存在
        deck = db.query(FlashcardDeck).filter(FlashcardDeck.id == card_data.deck_id).first()
        if not deck:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"目标闪卡组 ID {card_data.deck_id} 不存在"
            )
        card.deck_id = card_data.deck_id

    db.commit()
    db.refresh(card)

    return FlashcardResponse.model_validate(card)


@router.delete("/cards/{card_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_card(card_id: int, db: Session = Depends(get_db)):
    """删除闪卡"""
    card = db.query(Flashcard).filter(Flashcard.id == card_id).first()
    if not card:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"闪卡 ID {card_id} 不存在"
        )

    db.delete(card)
    db.commit()
    return None


# ==================== 复习 API ====================

@router.get("/review/today", response_model=TodayReviewResponse)
def get_today_review(deck_id: Optional[int] = None, db: Session = Depends(get_db)):
    """
    获取今日待复习的闪卡
    
    返回所有 next_review <= 当前时间的闪卡
    """
    now = datetime.now()
    query = db.query(Flashcard).filter(Flashcard.next_review <= now)
    
    if deck_id:
        query = query.filter(Flashcard.deck_id == deck_id)
    
    # 按下次复习时间排序，越早需要复习的排在前面
    cards = query.order_by(Flashcard.next_review.asc()).all()
    
    stats = TodayReviewStats(
        total_due=len(cards),
        completed=0,
        remaining=len(cards),
        correct_count=0,
        fuzzy_count=0,
        forgot_count=0
    )
    
    return TodayReviewResponse(
        stats=stats,
        cards=[FlashcardResponse.model_validate(c) for c in cards]
    )


@router.post("/review/{card_id}", response_model=ReviewResponse)
def submit_review(card_id: int, review_data: ReviewRequest, db: Session = Depends(get_db)):
    """
    提交复习结果
    
    quality: 0=忘记, 1=模糊, 2=记得
    """
    card = db.query(Flashcard).filter(Flashcard.id == card_id).first()
    if not card:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"闪卡 ID {card_id} 不存在"
        )
    
    # 获取闪卡组名称
    deck = db.query(FlashcardDeck).filter(FlashcardDeck.id == card.deck_id).first()
    deck_name = deck.name if deck else "未知"
    
    # 计算下次复习时间
    card.calculate_next_review(review_data.quality)
    
    db.commit()
    db.refresh(card)
    
    return ReviewResponse(
        id=card.id,
        front=card.front,
        back=card.back,
        deck_id=card.deck_id,
        deck_name=deck_name,
        ease_factor=card.ease_factor,
        interval=card.interval,
        next_review=card.next_review,
        total_reviews=card.total_reviews,
        score=card.get_score(),
        in_wrong_book=card.in_wrong_book,
        consecutive_correct=card.consecutive_correct
    )


@router.get("/review/stats")
def get_review_stats(db: Session = Depends(get_db)):
    """获取复习统计信息"""
    now = datetime.now()
    today_end = now.replace(hour=23, minute=59, second=59)
    
    # 今日待复习
    due_today = db.query(Flashcard).filter(
        and_(
            Flashcard.next_review <= today_end,
            Flashcard.next_review >= now.replace(hour=0, minute=0, second=0)
        )
    ).count()
    
    # 已过期（应该复习但还没复习的）
    overdue = db.query(Flashcard).filter(Flashcard.next_review < now).count()
    
    # 总闪卡数
    total_cards = db.query(Flashcard).count()
    
    # 总复习次数
    total_reviews = db.query(Flashcard).with_entities(
        Flashcard.total_reviews
    ).all()
    total_review_count = sum(r[0] for r in total_reviews)
    
    return {
        "due_today": due_today,
        "overdue": overdue,
        "total_cards": total_cards,
        "total_reviews": total_review_count
    }


# ==================== 错题本 API ====================

@router.get("/wrong-book", response_model=WrongBookResponse)
def get_wrong_book(db: Session = Depends(get_db)):
    """
    获取错题本列表
    
    返回所有在错题本中的闪卡（in_wrong_book = 1）
    按忘记次数降序排列
    """
    # 查询所有在错题本中的闪卡
    wrong_cards = db.query(Flashcard).filter(
        Flashcard.in_wrong_book == 1
    ).order_by(Flashcard.wrong_count.desc()).all()
    
    # 统计信息
    total_wrong = len(wrong_cards)
    total_wrong_reviews = sum(card.wrong_count for card in wrong_cards)
    
    stats = WrongBookStats(
        total_wrong=total_wrong,
        total_reviews=total_wrong_reviews
    )
    
    return WrongBookResponse(
        stats=stats,
        cards=[FlashcardResponse.model_validate(c) for c in wrong_cards]
    )


@router.get("/wrong-book/stats")
def get_wrong_book_stats(db: Session = Depends(get_db)):
    """获取错题本统计信息"""
    # 错题总数
    total_wrong = db.query(Flashcard).filter(Flashcard.in_wrong_book == 1).count()
    
    # 总忘记次数
    wrong_counts = db.query(Flashcard.wrong_count).filter(
        Flashcard.in_wrong_book == 1
    ).all()
    total_wrong_count = sum(w[0] for w in wrong_counts)
    
    # 最近加入错题本的闪卡
    recent_wrong = db.query(Flashcard).filter(
        Flashcard.in_wrong_book == 1
    ).order_by(Flashcard.last_review.desc()).limit(5).all()
    
    return {
        "total_wrong": total_wrong,
        "total_wrong_count": total_wrong_count,
        "recent_wrong": [
            {
                "id": c.id,
                "front": c.front[:50] + "..." if len(c.front) > 50 else c.front,
                "wrong_count": c.wrong_count,
                "consecutive_correct": c.consecutive_correct
            }
            for c in recent_wrong
        ]
    }


@router.post("/wrong-book/{card_id}/remove", response_model=FlashcardResponse)
def remove_from_wrong_book(card_id: int, db: Session = Depends(get_db)):
    """
    手动将闪卡移出错题本
    
    重置错题本相关字段
    """
    card = db.query(Flashcard).filter(Flashcard.id == card_id).first()
    if not card:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"闪卡 ID {card_id} 不存在"
        )
    
    card.in_wrong_book = 0
    card.consecutive_correct = 0
    db.commit()
    db.refresh(card)
    
    return FlashcardResponse.model_validate(card)


# ==================== 导入导出 API ====================

@router.get("/export/{format}")
def export_flashcards(
    format: str,
    mode: str = "simple",  # simple 或 full
    deck_id: Optional[int] = None,
    db: Session = Depends(get_db)
):
    """
    导出闪卡
    
    format: txt, md, csv
    mode: simple(仅闪卡内容), full(包含复习数据)
    deck_id: 可选，指定导出的闪卡组
    """
    if format not in ["txt", "md", "csv"]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="不支持的格式，请使用 txt、md 或 csv"
        )
    
    if mode not in ["simple", "full"]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="模式必须是 simple 或 full"
        )
    
    # 查询闪卡
    query = db.query(Flashcard)
    if deck_id:
        query = query.filter(Flashcard.deck_id == deck_id)
    cards = query.all()
    
    # 查询闪卡组
    decks = db.query(FlashcardDeck).all()
    deck_map = {d.id: d for d in decks}
    
    if format == "txt":
        content = export_to_txt(cards, deck_map, mode)
        media_type = "text/plain"
        filename = f"flashcards_{mode}.txt"
    elif format == "md":
        content = export_to_md(cards, deck_map, mode)
        media_type = "text/markdown"
        filename = f"flashcards_{mode}.md"
    else:  # csv
        content = export_to_csv(cards, deck_map, mode)
        media_type = "text/csv"
        filename = f"flashcards_{mode}.csv"
    
    from fastapi.responses import Response
    return Response(
        content=content,
        media_type=media_type,
        headers={
            "Content-Disposition": f'attachment; filename="{filename}"'
        }
    )


def export_to_txt(cards, deck_map, mode):
    """导出为 TXT 格式"""
    lines = []
    lines.append("# FlashCard 导出文件")
    lines.append(f"# 导出时间: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}")
    lines.append(f"# 导出模式: {'完整数据' if mode == 'full' else '仅闪卡'}")
    lines.append("")
    lines.append("# 格式说明:")
    lines.append("# 每张闪卡以 === 分隔")
    lines.append("# 问题行以 Q: 开头")
    lines.append("# 答案行以 A: 开头")
    if mode == "full":
        lines.append("# 标签行以 T: 开头")
        lines.append("# 闪卡组以 D: 开头")
        lines.append("# 复习数据以 R: 开头，格式: ease_factor|interval|repetitions|total_reviews|correct_reviews|wrong_reviews")
        lines.append("# 错题本数据以 W: 开头，格式: in_wrong_book|wrong_count|consecutive_correct")
    lines.append("")
    
    for card in cards:
        lines.append("===")
        lines.append(f"Q: {card.front}")
        lines.append(f"A: {card.back}")
        if mode == "full":
            if card.tags:
                lines.append(f"T: {card.tags}")
            deck = deck_map.get(card.deck_id)
            if deck:
                lines.append(f"D: {deck.name}")
            lines.append(f"R: {card.ease_factor}|{card.interval}|{card.repetitions}|{card.total_reviews}|{card.correct_reviews}|{card.wrong_reviews}")
            lines.append(f"W: {card.in_wrong_book}|{card.wrong_count}|{card.consecutive_correct}")
    
    lines.append("===")
    lines.append("")
    lines.append("# 文件结束")
    return "\n".join(lines)


def export_to_md(cards, deck_map, mode):
    """导出为 Markdown 格式"""
    lines = []
    lines.append("# FlashCard 导出文件")
    lines.append("")
    lines.append(f"> 导出时间: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}")
    lines.append(f"> 导出模式: {'完整数据' if mode == 'full' else '仅闪卡'}")
    lines.append("")
    lines.append("## 格式说明")
    lines.append("")
    lines.append("每张闪卡使用以下格式:")
    lines.append("```")
    lines.append("## 闪卡 [编号]")
    lines.append("**问题**: 问题内容")
    lines.append("**答案**: 答案内容")
    if mode == "full":
        lines.append("- **标签**: 标签")
        lines.append("- **闪卡组**: 闪卡组名称")
        lines.append("- **复习数据**: 难度因子|间隔|重复次数|总复习|正确|错误")
        lines.append("- **错题本**: 是否在错题本|忘记次数|连续答对")
    lines.append("```")
    lines.append("")
    
    for i, card in enumerate(cards, 1):
        lines.append(f"## 闪卡 {i}")
        lines.append("")
        lines.append(f"**问题**: {card.front}")
        lines.append("")
        lines.append(f"**答案**: {card.back}")
        lines.append("")
        if mode == "full":
            if card.tags:
                lines.append(f"- **标签**: {card.tags}")
            deck = deck_map.get(card.deck_id)
            if deck:
                lines.append(f"- **闪卡组**: {deck.name}")
            lines.append(f"- **复习数据**: {card.ease_factor:.2f}|{card.interval}|{card.repetitions}|{card.total_reviews}|{card.correct_reviews}|{card.wrong_reviews}")
            lines.append(f"- **错题本**: {card.in_wrong_book}|{card.wrong_count}|{card.consecutive_correct}")
            lines.append("")
        lines.append("---")
        lines.append("")
    
    return "\n".join(lines)


def export_to_csv(cards, deck_map, mode):
    """导出为 CSV 格式"""
    import io
    import csv
    
    output = io.StringIO()
    
    if mode == "simple":
        fieldnames = ["front", "back", "tags", "deck_name"]
        writer = csv.DictWriter(output, fieldnames=fieldnames)
        writer.writeheader()
        for card in cards:
            deck = deck_map.get(card.deck_id)
            writer.writerow({
                "front": card.front,
                "back": card.back,
                "tags": card.tags or "",
                "deck_name": deck.name if deck else ""
            })
    else:
        fieldnames = [
            "front", "back", "tags", "deck_name",
            "ease_factor", "interval", "repetitions",
            "total_reviews", "correct_reviews", "wrong_reviews",
            "in_wrong_book", "wrong_count", "consecutive_correct",
            "next_review", "last_review"
        ]
        writer = csv.DictWriter(output, fieldnames=fieldnames)
        writer.writeheader()
        for card in cards:
            deck = deck_map.get(card.deck_id)
            writer.writerow({
                "front": card.front,
                "back": card.back,
                "tags": card.tags or "",
                "deck_name": deck.name if deck else "",
                "ease_factor": card.ease_factor,
                "interval": card.interval,
                "repetitions": card.repetitions,
                "total_reviews": card.total_reviews,
                "correct_reviews": card.correct_reviews,
                "wrong_reviews": card.wrong_reviews,
                "in_wrong_book": card.in_wrong_book,
                "wrong_count": card.wrong_count,
                "consecutive_correct": card.consecutive_correct,
                "next_review": card.next_review.isoformat() if card.next_review else "",
                "last_review": card.last_review.isoformat() if card.last_review else ""
            })
    
    return output.getvalue()


# 导入请求体
from pydantic import BaseModel

class ImportRequest(BaseModel):
    content: str
    target_deck_id: Optional[int] = None  # 目标闪卡组ID，如果指定则忽略文件中的闪卡组信息
    create_new_deck: Optional[str] = None  # 创建新闪卡组的名称


@router.post("/import/{format}")
def import_flashcards(
    format: str,
    mode: str = "simple",
    request: ImportRequest = None,
    db: Session = Depends(get_db)
):
    """
    导入闪卡
    
    format: txt, md, csv
    mode: simple(仅闪卡内容), full(包含复习数据)
    request: 包含文件内容的请求体
        - content: 文件内容
        - target_deck_id: 目标闪卡组ID（可选，指定后所有闪卡导入到此组）
        - create_new_deck: 创建新闪卡组的名称（可选，优先级高于target_deck_id）
    """
    if format not in ["txt", "md", "csv"]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="不支持的格式，请使用 txt、md 或 csv"
        )
    
    if mode not in ["simple", "full"]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="模式必须是 simple 或 full"
        )
    
    if not request or not request.content:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="请提供文件内容"
        )
    
    content = request.content
    target_deck_id = request.target_deck_id
    create_new_deck = request.create_new_deck
    
    # 确定目标闪卡组
    target_deck = None
    if create_new_deck:
        # 创建新闪卡组
        existing = db.query(FlashcardDeck).filter(FlashcardDeck.name == create_new_deck).first()
        if existing:
            target_deck = existing
        else:
            target_deck = FlashcardDeck(name=create_new_deck)
            db.add(target_deck)
            db.commit()
            db.refresh(target_deck)
    elif target_deck_id:
        # 使用指定的闪卡组
        target_deck = db.query(FlashcardDeck).filter(FlashcardDeck.id == target_deck_id).first()
        if not target_deck:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"闪卡组 ID {target_deck_id} 不存在"
            )
    
    try:
        if format == "txt":
            cards_data = parse_txt(content, mode)
        elif format == "md":
            cards_data = parse_md(content, mode)
        else:
            cards_data = parse_csv(content, mode)
        
        # 导入数据
        imported_count = 0
        skipped_count = 0
        
        for card_data in cards_data:
            # 确定闪卡组
            if target_deck:
                # 使用指定的目标闪卡组
                deck = target_deck
            else:
                # 使用文件中的闪卡组信息
                deck_name = card_data.get("deck_name", "默认闪卡组")
                deck = db.query(FlashcardDeck).filter(FlashcardDeck.name == deck_name).first()
                if not deck:
                    deck = FlashcardDeck(name=deck_name)
                    db.add(deck)
                    db.commit()
                    db.refresh(deck)
            
            # 检查是否已存在相同内容的闪卡
            existing = db.query(Flashcard).filter(
                Flashcard.deck_id == deck.id,
                Flashcard.front == card_data["front"]
            ).first()
            
            if existing:
                skipped_count += 1
                continue
            
            # 创建闪卡
            card = Flashcard(
                deck_id=deck.id,
                front=card_data["front"],
                back=card_data["back"],
                tags=card_data.get("tags", "")
            )
            
            # 如果是完整模式，导入复习数据
            if mode == "full":
                card.ease_factor = card_data.get("ease_factor", 2.5)
                card.interval = card_data.get("interval", 0)
                card.repetitions = card_data.get("repetitions", 0)
                card.total_reviews = card_data.get("total_reviews", 0)
                card.correct_reviews = card_data.get("correct_reviews", 0)
                card.wrong_reviews = card_data.get("wrong_reviews", 0)
                card.in_wrong_book = card_data.get("in_wrong_book", 0)
                card.wrong_count = card_data.get("wrong_count", 0)
                card.consecutive_correct = card_data.get("consecutive_correct", 0)
                
                if card_data.get("next_review"):
                    try:
                        card.next_review = datetime.fromisoformat(card_data["next_review"])
                    except:
                        card.next_review = datetime.now()
            
            db.add(card)
            imported_count += 1
        
        db.commit()
        
        return {
            "success": True,
            "imported": imported_count,
            "skipped": skipped_count,
            "total": len(cards_data)
        }
        
    except Exception as e:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"导入失败: {str(e)}"
        )


def parse_txt(content, mode):
    """解析 TXT 格式"""
    cards = []
    current_card = {}
    
    for line in content.split("\n"):
        line = line.strip()
        
        if line.startswith("==="):
            if current_card.get("front") and current_card.get("back"):
                cards.append(current_card)
            current_card = {}
        elif line.startswith("Q:"):
            current_card["front"] = line[2:].strip()
        elif line.startswith("A:"):
            current_card["back"] = line[2:].strip()
        elif line.startswith("T:") and mode == "full":
            current_card["tags"] = line[2:].strip()
        elif line.startswith("D:") and mode == "full":
            current_card["deck_name"] = line[2:].strip()
        elif line.startswith("R:") and mode == "full":
            parts = line[2:].strip().split("|")
            if len(parts) >= 6:
                current_card["ease_factor"] = float(parts[0])
                current_card["interval"] = int(parts[1])
                current_card["repetitions"] = int(parts[2])
                current_card["total_reviews"] = int(parts[3])
                current_card["correct_reviews"] = int(parts[4])
                current_card["wrong_reviews"] = int(parts[5])
        elif line.startswith("W:") and mode == "full":
            parts = line[2:].strip().split("|")
            if len(parts) >= 3:
                current_card["in_wrong_book"] = int(parts[0])
                current_card["wrong_count"] = int(parts[1])
                current_card["consecutive_correct"] = int(parts[2])
    
    # 处理最后一张卡片
    if current_card.get("front") and current_card.get("back"):
        cards.append(current_card)
    
    return cards


def parse_md(content, mode):
    """解析 Markdown 格式"""
    cards = []
    current_card = {}
    
    for line in content.split("\n"):
        line = line.strip()
        
        if line.startswith("## 闪卡"):
            if current_card.get("front") and current_card.get("back"):
                cards.append(current_card)
            current_card = {}
        elif line.startswith("**问题**:"):
            current_card["front"] = line.replace("**问题**:", "").strip()
        elif line.startswith("**答案**:"):
            current_card["back"] = line.replace("**答案**:", "").strip()
        elif line.startswith("- **标签**:") and mode == "full":
            current_card["tags"] = line.replace("- **标签**:", "").strip()
        elif line.startswith("- **闪卡组**:") and mode == "full":
            current_card["deck_name"] = line.replace("- **闪卡组**:", "").strip()
        elif line.startswith("- **复习数据**:") and mode == "full":
            parts = line.replace("- **复习数据**:", "").strip().split("|")
            if len(parts) >= 6:
                current_card["ease_factor"] = float(parts[0])
                current_card["interval"] = int(parts[1])
                current_card["repetitions"] = int(parts[2])
                current_card["total_reviews"] = int(parts[3])
                current_card["correct_reviews"] = int(parts[4])
                current_card["wrong_reviews"] = int(parts[5])
        elif line.startswith("- **错题本**:") and mode == "full":
            parts = line.replace("- **错题本**:", "").strip().split("|")
            if len(parts) >= 3:
                current_card["in_wrong_book"] = int(parts[0])
                current_card["wrong_count"] = int(parts[1])
                current_card["consecutive_correct"] = int(parts[2])
    
    # 处理最后一张卡片
    if current_card.get("front") and current_card.get("back"):
        cards.append(current_card)
    
    return cards


def parse_csv(content, mode):
    """解析 CSV 格式"""
    import io
    import csv
    
    cards = []
    reader = csv.DictReader(io.StringIO(content))
    
    for row in reader:
        card = {
            "front": row.get("front", ""),
            "back": row.get("back", ""),
            "tags": row.get("tags", ""),
            "deck_name": row.get("deck_name", "默认闪卡组")
        }
        
        if mode == "full":
            try:
                card["ease_factor"] = float(row.get("ease_factor", 2.5))
                card["interval"] = int(row.get("interval", 0))
                card["repetitions"] = int(row.get("repetitions", 0))
                card["total_reviews"] = int(row.get("total_reviews", 0))
                card["correct_reviews"] = int(row.get("correct_reviews", 0))
                card["wrong_reviews"] = int(row.get("wrong_reviews", 0))
                card["in_wrong_book"] = int(row.get("in_wrong_book", 0))
                card["wrong_count"] = int(row.get("wrong_count", 0))
                card["consecutive_correct"] = int(row.get("consecutive_correct", 0))
                card["next_review"] = row.get("next_review", "")
            except:
                pass
        
        if card["front"] and card["back"]:
            cards.append(card)
    
    return cards


@router.get("/import/format-help")
def get_import_format_help():
    """获取导入格式帮助"""
    return {
        "txt": {
            "simple": {
                "description": "TXT 简单模式 - 仅导入闪卡内容",
                "format": """
===
Q: 问题内容
A: 答案内容
===
Q: 另一个问题
A: 另一个答案
===
""".strip(),
                "tips": [
                    "每张闪卡以 === 分隔",
                    "问题行以 Q: 开头",
                    "答案行以 A: 开头",
                    "以 # 开头的行会被忽略"
                ]
            },
            "full": {
                "description": "TXT 完整模式 - 包含复习和错题本数据",
                "format": """
===
Q: 问题内容
A: 答案内容
T: 标签1,标签2
D: 闪卡组名称
R: 2.5|7|3|10|8|2
W: 0|2|0
===
""".strip(),
                "tips": [
                    "T: 标签（可选）",
                    "D: 闪卡组名称（可选，默认为'默认闪卡组'）",
                    "R: 复习数据 - 难度因子|间隔天数|重复次数|总复习|正确|错误",
                    "W: 错题本数据 - 是否在错题本(0/1)|忘记次数|连续答对"
                ]
            }
        },
        "md": {
            "simple": {
                "description": "Markdown 简单模式 - 仅导入闪卡内容",
                "format": """
## 闪卡 1

**问题**: 问题内容

**答案**: 答案内容

---

## 闪卡 2

**问题**: 另一个问题

**答案**: 另一个答案

---
""".strip(),
                "tips": [
                    "每张闪卡以 ## 闪卡 开头",
                    "问题以 **问题**: 开头",
                    "答案以 **答案**: 开头",
                    "闪卡之间用 --- 分隔"
                ]
            },
            "full": {
                "description": "Markdown 完整模式 - 包含复习和错题本数据",
                "format": """
## 闪卡 1

**问题**: 问题内容

**答案**: 答案内容

- **标签**: 标签1,标签2
- **闪卡组**: 闪卡组名称
- **复习数据**: 2.50|7|3|10|8|2
- **错题本**: 0|2|0

---
""".strip(),
                "tips": [
                    "标签、闪卡组、复习数据、错题本数据均为可选",
                    "复习数据格式: 难度因子|间隔|重复次数|总复习|正确|错误",
                    "错题本格式: 是否在错题本|忘记次数|连续答对"
                ]
            }
        },
        "csv": {
            "simple": {
                "description": "CSV 简单模式 - 仅导入闪卡内容",
                "format": """front,back,tags,deck_name
问题内容,答案内容,标签1 标签2,闪卡组名称
另一个问题,另一个答案,,默认闪卡组""",
                "tips": [
                    "第一行为表头，必须包含 front, back",
                    "tags 和 deck_name 为可选列",
                    "使用逗号分隔，内容中的逗号需要用引号包裹"
                ]
            },
            "full": {
                "description": "CSV 完整模式 - 包含复习和错题本数据",
                "format": """front,back,tags,deck_name,ease_factor,interval,repetitions,total_reviews,correct_reviews,wrong_reviews,in_wrong_book,wrong_count,consecutive_correct,next_review,last_review
问题内容,答案内容,标签,闪卡组,2.5,7,3,10,8,2,0,2,0,2024-01-15T10:00:00,2024-01-10T09:00:00""",
                "tips": [
                    "必须包含简单模式的所有列",
                    "复习数据列: ease_factor, interval, repetitions, total_reviews, correct_reviews, wrong_reviews",
                    "错题本列: in_wrong_book, wrong_count, consecutive_correct",
                    "时间列: next_review, last_review (ISO 格式)"
                ]
            }
        }
    }
