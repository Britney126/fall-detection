import os
import time
import datetime
import requests
import json

class AlertService:
    def __init__(self):
        """初始化告警服务"""
        # 配置文件路径
        self.config_path = os.path.join('app', 'config', 'alert_config.json')
        self.config = self._load_config()
        
        # 告警历史
        self.alert_history = []
        
        # 告警冷却时间（秒）
        self.alert_cooldown = 300  # 5分钟
        self.last_alert_time = 0
    
    def _load_config(self):
        """加载告警配置"""
        default_config = {
            'sms': {
                'enabled': False,
                'api_key': '',
                'api_secret': '',
                'sender': '',
                'recipients': []
            },
            'wechat': {
                'enabled': False,
                'app_id': '',
                'app_secret': '',
                'template_id': '',
                'users': []
            },
            'email': {
                'enabled': False,
                'smtp_server': '',
                'smtp_port': 587,
                'username': '',
                'password': '',
                'sender': '',
                'recipients': []
            }
        }
        
        if os.path.exists(self.config_path):
            try:
                with open(self.config_path, 'r', encoding='utf-8') as f:
                    config = json.load(f)
                # 合并默认配置和用户配置
                for key in default_config:
                    if key not in config:
                        config[key] = default_config[key]
                return config
            except Exception as e:
                print(f"加载配置文件失败: {e}")
                return default_config
        else:
            # 创建默认配置文件
            os.makedirs(os.path.dirname(self.config_path), exist_ok=True)
            with open(self.config_path, 'w', encoding='utf-8') as f:
                json.dump(default_config, f, ensure_ascii=False, indent=2)
            return default_config
    
    def send_alert(self, alert_type, message, details=None):
        """发送告警
        
        Args:
            alert_type: 告警类型，如 'fall_detected', 'device_offline' 等
            message: 告警消息
            details: 告警详细信息
        """
        # 检查冷却时间
        current_time = time.time()
        if current_time - self.last_alert_time < self.alert_cooldown:
            print(f"告警冷却中，跳过发送: {message}")
            return False
        
        # 记录告警
        alert = {
            'id': len(self.alert_history) + 1,
            'type': alert_type,
            'message': message,
            'details': details,
            'timestamp': datetime.datetime.now().isoformat()
        }
        self.alert_history.append(alert)
        
        # 发送各种类型的告警
        success = True
        
        if self.config['sms']['enabled']:
            sms_success = self._send_sms(message, details)
            success = success and sms_success
        
        if self.config['wechat']['enabled']:
            wechat_success = self._send_wechat(message, details)
            success = success and wechat_success
        
        if self.config['email']['enabled']:
            email_success = self._send_email(message, details)
            success = success and email_success
        
        # 更新最后告警时间
        if success:
            self.last_alert_time = current_time
        
        return success
    
    def _send_sms(self, message, details=None):
        """发送短信告警
        
        这里使用模拟实现，实际项目中需要集成真实的短信服务API
        """
        try:
            recipients = self.config['sms']['recipients']
            if not recipients:
                print("未配置短信接收人")
                return False
            
            # 模拟短信发送
            print(f"[短信告警] 发送给: {recipients}")
            print(f"[短信告警] 内容: {message}")
            if details:
                print(f"[短信告警] 详情: {details}")
            
            # 实际项目中，这里应该调用短信服务API
            # 例如使用Twilio、阿里云短信等
            
            return True
        except Exception as e:
            print(f"发送短信失败: {e}")
            return False
    
    def _send_wechat(self, message, details=None):
        """发送微信告警
        
        这里使用模拟实现，实际项目中需要集成真实的微信服务API
        """
        try:
            users = self.config['wechat']['users']
            if not users:
                print("未配置微信接收人")
                return False
            
            # 模拟微信发送
            print(f"[微信告警] 发送给: {users}")
            print(f"[微信告警] 内容: {message}")
            if details:
                print(f"[微信告警] 详情: {details}")
            
            # 实际项目中，这里应该调用微信服务API
            # 例如使用企业微信机器人、微信公众号等
            
            return True
        except Exception as e:
            print(f"发送微信失败: {e}")
            return False
    
    def _send_email(self, message, details=None):
        """发送邮件告警
        
        这里使用模拟实现，实际项目中需要集成真实的邮件服务
        """
        try:
            recipients = self.config['email']['recipients']
            if not recipients:
                print("未配置邮件接收人")
                return False
            
            # 模拟邮件发送
            print(f"[邮件告警] 发送给: {recipients}")
            print(f"[邮件告警] 内容: {message}")
            if details:
                print(f"[邮件告警] 详情: {details}")
            
            # 实际项目中，这里应该使用smtplib发送邮件
            
            return True
        except Exception as e:
            print(f"发送邮件失败: {e}")
            return False
    
    def get_alert_history(self):
        """获取告警历史"""
        return self.alert_history
    
    def clear_alert_history(self):
        """清除告警历史"""
        self.alert_history = []
    
    def update_config(self, new_config):
        """更新告警配置"""
        self.config.update(new_config)
        with open(self.config_path, 'w', encoding='utf-8') as f:
            json.dump(self.config, f, ensure_ascii=False, indent=2)

# 创建全局告警服务实例
alert_service = AlertService()
