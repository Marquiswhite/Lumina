"""
数据库迁移脚本 - 添加错题本相关字段
"""
import sqlite3
import os

def migrate():
    # 数据库路径
    db_path = os.path.join(os.path.dirname(__file__), 'knowledge_base.db')
    
    if not os.path.exists(db_path):
        print("数据库文件不存在，将在启动时自动创建")
        return
    
    conn = sqlite3.connect(db_path)
    cursor = conn.cursor()
    
    # 检查列是否已存在
    cursor.execute("PRAGMA table_info(flashcards)")
    columns = [column[1] for column in cursor.fetchall()]
    
    # 添加新列
    new_columns = [
        ("in_wrong_book", "INTEGER DEFAULT 0"),
        ("wrong_count", "INTEGER DEFAULT 0"),
        ("consecutive_correct", "INTEGER DEFAULT 0")
    ]
    
    for col_name, col_type in new_columns:
        if col_name not in columns:
            try:
                cursor.execute(f"ALTER TABLE flashcards ADD COLUMN {col_name} {col_type}")
                print(f"已添加列: {col_name}")
            except sqlite3.OperationalError as e:
                print(f"添加列 {col_name} 失败: {e}")
    
    conn.commit()
    conn.close()
    print("数据库迁移完成！")

if __name__ == "__main__":
    migrate()
