import os
import time
import datetime
import json
import hashlib

class UserManager:
    def __init__(self):
        """初始化用户管理模块"""
        # 用户数据存储路径
        self.data_path = os.path.join('app', 'data', 'users')
        os.makedirs(self.data_path, exist_ok=True)
        
        # 用户数据
        self.users = []
        
        # 角色权限
        self.roles = {
            'admin': ['full_access'],
            'caregiver': ['view_dashboard', 'view_alerts', 'view_health_data'],
            'family': ['view_dashboard', 'view_alerts']
        }
        
        # 加载用户数据
        self._load_users()
        
        # 创建默认管理员用户
        self._create_default_admin()
    
    def _load_users(self):
        """加载用户数据"""
        user_file = os.path.join(self.data_path, 'users.json')
        if os.path.exists(user_file):
            try:
                with open(user_file, 'r', encoding='utf-8') as f:
                    self.users = json.load(f)
            except Exception as e:
                print(f"加载用户数据失败: {e}")
                self.users = []
    
    def _save_users(self):
        """保存用户数据"""
        user_file = os.path.join(self.data_path, 'users.json')
        try:
            with open(user_file, 'w', encoding='utf-8') as f:
                json.dump(self.users, f, ensure_ascii=False, indent=2)
        except Exception as e:
            print(f"保存用户数据失败: {e}")
    
    def _create_default_admin(self):
        """创建默认管理员用户"""
        # 检查是否已有管理员用户
        admin_exists = any(user['role'] == 'admin' for user in self.users)
        if not admin_exists:
            # 创建默认管理员用户
            admin_user = {
                'id': 1,
                'username': 'admin',
                'password': self._hash_password('admin123'),
                'role': 'admin',
                'name': '管理员',
                'created_at': datetime.datetime.now().isoformat()
            }
            self.users.append(admin_user)
            self._save_users()
            print("已创建默认管理员用户: admin/admin123")
    
    def _hash_password(self, password):
        """密码哈希
        
        Args:
            password: 原始密码
        
        Returns:
            哈希后的密码
        """
        return hashlib.sha256(password.encode()).hexdigest()
    
    def authenticate(self, username, password):
        """用户认证
        
        Args:
            username: 用户名
            password: 密码
        
        Returns:
            用户信息字典，认证失败返回None
        """
        for user in self.users:
            if user['username'] == username and user['password'] == self._hash_password(password):
                # 复制用户信息，不包含密码
                user_info = user.copy()
                del user_info['password']
                return user_info
        return None
    
    def create_user(self, username, password, role, name):
        """创建用户
        
        Args:
            username: 用户名
            password: 密码
            role: 角色
            name: 姓名
        
        Returns:
            创建的用户信息
        """
        # 检查用户名是否已存在
        if any(user['username'] == username for user in self.users):
            raise ValueError('用户名已存在')
        
        # 检查角色是否有效
        if role not in self.roles:
            raise ValueError('无效的角色')
        
        # 创建用户
        user = {
            'id': len(self.users) + 1,
            'username': username,
            'password': self._hash_password(password),
            'role': role,
            'name': name,
            'created_at': datetime.datetime.now().isoformat()
        }
        
        self.users.append(user)
        self._save_users()
        
        # 返回用户信息，不包含密码
        user_info = user.copy()
        del user_info['password']
        return user_info
    
    def update_user(self, user_id, **kwargs):
        """更新用户信息
        
        Args:
            user_id: 用户ID
            **kwargs: 要更新的字段
        
        Returns:
            更新后的用户信息
        """
        for user in self.users:
            if user['id'] == user_id:
                # 更新密码
                if 'password' in kwargs:
                    user['password'] = self._hash_password(kwargs['password'])
                    del kwargs['password']
                
                # 更新其他字段
                for key, value in kwargs.items():
                    if key in user:
                        user[key] = value
                
                self._save_users()
                
                # 返回用户信息，不包含密码
                user_info = user.copy()
                del user_info['password']
                return user_info
        
        raise ValueError('用户不存在')
    
    def delete_user(self, user_id):
        """删除用户
        
        Args:
            user_id: 用户ID
        
        Returns:
            是否删除成功
        """
        # 不允许删除管理员用户
        for user in self.users:
            if user['id'] == user_id and user['role'] == 'admin':
                raise ValueError('不能删除管理员用户')
        
        # 删除用户
        self.users = [user for user in self.users if user['id'] != user_id]
        self._save_users()
        return True
    
    def get_users(self):
        """获取所有用户
        
        Returns:
            用户列表，不包含密码
        """
        user_list = []
        for user in self.users:
            user_info = user.copy()
            del user_info['password']
            user_list.append(user_info)
        return user_list
    
    def get_user(self, user_id):
        """获取指定用户
        
        Args:
            user_id: 用户ID
        
        Returns:
            用户信息，不包含密码
        """
        for user in self.users:
            if user['id'] == user_id:
                user_info = user.copy()
                del user_info['password']
                return user_info
        return None
    
    def check_permission(self, user_role, permission):
        """检查用户权限
        
        Args:
            user_role: 用户角色
            permission: 权限
        
        Returns:
            是否有权限
        """
        if user_role not in self.roles:
            return False
        
        # 管理员拥有所有权限
        if user_role == 'admin':
            return True
        
        return permission in self.roles[user_role]

# 创建全局用户管理实例
user_manager = UserManager()
