import requests
import os

# 测试图片路径（如果不存在，会创建一个简单的测试图片）
test_image_path = 'test_fall.jpg'

# 创建一个简单的测试图片（如果不存在）
if not os.path.exists(test_image_path):
    from PIL import Image, ImageDraw, ImageFont
    img = Image.new('RGB', (640, 480), color=(73, 109, 137))
    d = ImageDraw.Draw(img)
    d.text((10, 10), "Test Fall Image", fill=(255, 255, 0))
    img.save(test_image_path)
    print(f"Created test image: {test_image_path}")

# 测试图片检测API
print("Testing /api/detect endpoint...")
try:
    with open(test_image_path, 'rb') as f:
        response = requests.post('http://localhost:5001/api/detect', files={'image': f})
    print(f"Status code: {response.status_code}")
    print(f"Response: {response.json()}")
except Exception as e:
    print(f"Error: {e}")

# 测试状态API
print("\nTesting /api/status endpoint...")
try:
    response = requests.get('http://localhost:5001/api/status')
    print(f"Status code: {response.status_code}")
    print(f"Response: {response.json()}")
except Exception as e:
    print(f"Error: {e}")
