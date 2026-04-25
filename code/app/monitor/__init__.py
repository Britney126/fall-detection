from flask import Blueprint

bp = Blueprint('monitor', __name__)

# 延迟导入routes以避免循环依赖问题
# from app.monitor import routes 