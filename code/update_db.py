"""
数据库表结构更新脚本
用于添加Alert表中缺少的字段
"""
import sqlite3
import os
from datetime import datetime

# 假设SQLite数据库文件位于instance目录
DB_PATH = 'instance/app.db'

def update_alerts_table():
    """添加Alert表中缺少的字段"""
    
    # 确保数据库文件存在
    if not os.path.exists(DB_PATH):
        print(f"错误: 数据库文件 {DB_PATH} 不存在!")
        return False
    
    # 连接到数据库
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()
    
    # 检查表是否存在
    cursor.execute("SELECT name FROM sqlite_master WHERE type='table' AND name='alerts'")
    if not cursor.fetchone():
        print("错误: alerts表不存在!")
        conn.close()
        return False
    
    # 获取现有列
    cursor.execute('PRAGMA table_info(alerts)')
    columns = [column[1] for column in cursor.fetchall()]
    
    # 需要添加的列
    new_columns = {
        'processed_at': 'TIMESTAMP',
        'processed_by_id': 'INTEGER',
        'notes': 'TEXT',
        'action_taken': 'VARCHAR(50)',
        'false_alarm_reason': 'VARCHAR(50)'
    }
    
    # 添加缺失的列
    for column, column_type in new_columns.items():
        if column not in columns:
            try:
                print(f"添加列: {column}")
                cursor.execute(f"ALTER TABLE alerts ADD COLUMN {column} {column_type}")
            except sqlite3.OperationalError as e:
                print(f"添加列 {column} 时出错: {e}")
    
    # 提交更改
    conn.commit()
    conn.close()
    
    print("数据库表结构更新完成!")
    return True

if __name__ == "__main__":
    print("开始更新数据库表结构...")
    update_alerts_table() 