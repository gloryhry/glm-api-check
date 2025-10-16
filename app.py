"""
智谱API余额查询应用
Flask主应用文件
"""

from flask import Flask, render_template, request, jsonify
from flask_cors import CORS
import os
from services.zhipu_api import ZhipuAPIClient

app = Flask(__name__)
CORS(app)  # 启用跨域支持

# 初始化API客户端
api_client = ZhipuAPIClient()

@app.route('/')
def index():
    """返回主页面"""
    return render_template('index.html')

@app.route('/api/validate-keys', methods=['POST'])
def validate_keys():
    """验证API KEY并检测重复"""
    try:
        data = request.get_json()
        keys_text = data.get('keys_text', '')
        
        if not keys_text.strip():
            return jsonify({
                'valid_keys': [],
                'duplicates': [],
                'invalid': [],
                'error': '请输入API KEY'
            })
        
        # 分割和清理KEY
        all_keys = [key.strip() for key in keys_text.strip().split('\n') if key.strip()]
        
        valid_keys = []
        duplicates = []
        invalid = []
        seen_keys = set()
        
        for key in all_keys:
            # 检查重复
            if key in seen_keys:
                duplicates.append(key)
                continue
            
            seen_keys.add(key)
            
            # 验证格式
            if api_client.validate_api_key(key):
                valid_keys.append(key)
            else:
                invalid.append(key)
        
        return jsonify({
            'valid_keys': valid_keys,
            'duplicates': duplicates,
            'invalid': invalid,
            'total_count': len(all_keys)
        })
        
    except Exception as e:
        return jsonify({'error': f'验证失败: {str(e)}'}), 500

@app.route('/api/query-balances', methods=['POST'])
def query_balances():
    """分页查询API KEY余额"""
    try:
        data = request.get_json()
        api_keys = data.get('api_keys', [])
        page = int(data.get('page', 1))
        per_page = int(data.get('per_page', 10))
        
        if not api_keys:
            return jsonify({'error': '请提供API KEY列表'}), 400
        
        if page < 1:
            page = 1
        
        # 查询余额
        result = api_client.query_balances_batch(api_keys, page, per_page)
        
        return jsonify({
            'status': 'success',
            'data': result
        })
        
    except ValueError as e:
        return jsonify({'error': f'参数错误: {str(e)}'}), 400
    except Exception as e:
        return jsonify({'error': f'查询失败: {str(e)}'}), 500

@app.route('/health')
def health_check():
    """健康检查端点"""
    return jsonify({'status': 'healthy', 'service': '智谱API余额查询'})

if __name__ == '__main__':
    # 确保模板和静态文件目录存在
    os.makedirs('templates', exist_ok=True)
    os.makedirs('static/css', exist_ok=True)
    os.makedirs('static/js', exist_ok=True)
    
    print("启动智谱API余额查询服务...")
    print("访问地址: http://localhost:5000")
    app.run(debug=True, host='0.0.0.0', port=5000)