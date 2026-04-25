import requests
import os

test_image_path = 'test_fall.jpg'

if not os.path.exists(test_image_path):
    print(f"测试图片不存在: {test_image_path}")
    print("请上传一张跌倒图片到项目根目录，命名为 test_fall.jpg")
    exit(1)

print(f"正在测试API: http://localhost:8000/api/detect")
print(f"测试图片: {test_image_path}")

try:
    with open(test_image_path, 'rb') as f:
        files = {'image': ('test.jpg', f, 'image/jpeg')}
        response = requests.post('http://localhost:8000/api/detect', files=files, timeout=30)

    print(f"状态码: {response.status_code}")
    print(f"响应内容: {response.text}")

    if response.status_code == 200:
        result = response.json()
        print(f"\n检测结果:")
        print(f"  - 成功: {result.get('success')}")
        print(f"  - 跌倒检测: {result.get('has_fall')}")
        print(f"  - 置信度: {result.get('confidence')}")
    else:
        print(f"\n错误: {response.text}")

except Exception as e:
    print(f"请求失败: {e}")