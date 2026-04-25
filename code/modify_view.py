"""
临时修复主页视图
添加兼容性代码，避免数据库字段缺失导致的500错误
"""
import os
import re

# 主路由文件路径
ROUTES_FILE = 'app/main/routes.py'

def modify_index_route():
    """修改index路由，添加兼容性代码"""
    if not os.path.exists(ROUTES_FILE):
        print(f"错误: 路由文件 {ROUTES_FILE} 不存在!")
        return False
    
    # 读取文件内容
    with open(ROUTES_FILE, 'r', encoding='utf-8') as file:
        content = file.read()
    
    # 查找index函数定义
    index_match = re.search(r'@bp\.route\(\'/\'\)\s+@login_required\s+def index\(\):(.*?)@bp\.route', 
                           content, re.DOTALL)
    
    if not index_match:
        print("错误: 找不到index函数!")
        return False
    
    index_code = index_match.group(1)
    
    # 检查是否包含导致错误的代码
    if 'alert_count = Alert.query.filter_by(status=\'未处理\').count()' in index_code:
        # 替换为安全的查询
        safe_index_code = index_code.replace(
            'alert_count = Alert.query.filter_by(status=\'未处理\').count()',
            'try:\n    alert_count = Alert.query.filter_by(status=\'未处理\').count()\nexcept Exception as e:\n    print(f"警告: {e}")\n    alert_count = 0'
        )
        
        # 替换原内容
        modified_content = content.replace(index_code, safe_index_code)
        
        # 写回文件
        with open(ROUTES_FILE, 'w', encoding='utf-8') as file:
            file.write(modified_content)
        
        print("成功修改index视图，添加了兼容性代码")
        return True
    else:
        print("未找到需要修改的代码")
        return False

if __name__ == "__main__":
    print("开始修改视图函数...")
    modify_index_route() 