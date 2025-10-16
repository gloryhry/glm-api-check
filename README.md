# 智谱API余额查询工具

基于Flask开发的智谱API KEY余额批量查询工具，支持分页查询和实时显示。

## 功能特性

- 🔍 **批量验证** - 支持多行输入，自动检测重复和格式
- 📊 **分页查询** - 每页最多10个API KEY，避免请求过载
- 📈 **实时统计** - 显示各类余额汇总信息
- 🎨 **现代UI** - 复刻原TypeScript版本的界面设计
- ⚡ **并发处理** - 使用线程池提高查询效率
- 🔄 **重试机制** - 自动重试失败的请求
- 📱 **响应式设计** - 支持移动端访问

## 快速开始

### 环境要求

- Python 3.8+
- pip 或 uv

### 安装步骤

1. **克隆或下载项目**
   ```bash
   # 如果您已有项目文件，跳过此步骤
   ```

2. **创建虚拟环境（推荐使用uv）**
   ```bash
   # 使用uv创建虚拟环境
   uv venv
   
   # 激活虚拟环境 (Windows)
   .venv\Scripts\activate
   
   # 激活虚拟环境 (Linux/Mac)
   source .venv/bin/activate
   ```

3. **安装依赖**
   ```bash
   pip install -r requirements.txt
   ```

4. **运行应用**
   ```bash
   python app.py
   ```

5. **访问应用**
   
   打开浏览器访问：http://localhost:5000

## 使用方法

### 1. 输入API KEY

在文本框中输入智谱API KEY，每行一个

### 2. 验证KEY

点击"🔍 验证KEY"按钮，系统会：
- 检查API KEY格式
- 检测重复的KEY
- 显示验证结果统计

### 3. 查询余额

验证通过后，点击"🚀 开始查询"按钮：
- 系统会分页查询（每页10个KEY）
- 显示7种不同类型的余额
- 提供汇总统计信息

### 4. 分页浏览

如果API KEY数量超过10个，可以使用分页控件：
- 页面选择器：直接跳转到指定页面
- 上一页/下一页：顺序浏览

## 余额类型说明

| 类型 | 说明 | Bundle ID |
|------|------|-----------|
| 💰 通用 | 通用模型余额 | bundle_502 |
| 🔹 GLM-4.6 | GLM-4.6模型 | bundle_787 |
| 🧩 GLM-4.5 | GLM-4.5模型 | bundle_664 |
| 🔸 GLM-4.5V | GLM-4.5V视觉模型 | bundle_685 |
| 🔷 GLM-4.5Air | GLM-4.5Air轻量模型 | bundle_665 |
| 🔍 Search | 搜索功能 | bundle_688 |
| 🎬 CogV | 图像/视频理解 | bundle_689 |

## 项目结构

```
glm-monitor-python/
├── templates/
│   └── index.html          # 主页面模板
├── static/
│   ├── css/
│   │   └── style.css       # 样式文件
│   └── js/
│       └── app.js          # 前端JavaScript
├── services/
│   └── zhipu_api.py        # 智谱API服务
├── models/                 # 数据模型（预留）
├── app.py                  # Flask主应用
├── requirements.txt        # 依赖列表
└── README.md              # 使用说明
```

## API接口

### 验证API KEY
```
POST /api/validate-keys
Content-Type: application/json

{
  "keys_text": "key1\nkey2\nkey3"
}
```

### 查询余额
```
POST /api/query-balances
Content-Type: application/json

{
  "api_keys": ["key1", "key2"],
  "page": 1,
  "per_page": 10
}
```

## 技术栈

- **后端**: Flask + Flask-CORS
- **前端**: HTML5 + CSS3 + JavaScript (ES6+)
- **HTTP客户端**: Requests
- **并发处理**: concurrent.futures
- **样式**: 原生CSS（响应式设计）

## 性能优化

- 使用线程池并发查询API KEY
- 实现请求重试机制（最多3次）
- 分页处理避免一次性请求过多
- 前端防抖和状态管理

## 错误处理

- 网络超时自动重试
- 详细的错误信息提示
- API KEY格式验证
- 重复KEY检测

## 注意事项

1. **API KEY安全**: 请妥善保管您的API KEY，不要在公共场合泄露
2. **请求频率**: 建议控制查询频率，避免触发智谱API的频率限制
3. **网络环境**: 确保网络连接稳定，以便正常查询余额
4. **浏览器兼容**: 推荐使用现代浏览器（Chrome、Firefox、Safari、Edge）

## 故障排除

### 常见问题

**Q: 验证时显示"无效KEY"**
A: 请检查API KEY格式，应为32字符.16字符的格式

**Q: 查询时显示"请求失败"**
A: 检查网络连接，或API KEY是否有效

**Q: 页面显示异常**
A: 尝试刷新页面或清除浏览器缓存

**Q: 分页不工作**
A: 确保有有效的API KEY并且验证通过

### 日志查看

应用运行时的错误信息会显示在控制台中，可以通过以下方式查看详细日志：
```bash
python app.py
```

## 更新日志

- ✨ 初始版本发布
- 🔍 支持批量API KEY验证
- 📊 实现分页余额查询
- 🎨 复刻原UI设计
- ⚡ 添加并发查询和重试机制

## 贡献

欢迎提交Issue和Pull Request来改进这个项目！

## 许可证

本项目基于MIT许可证开源。