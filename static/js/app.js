// 智谱API余额查询页面JavaScript
// 处理用户交互和API请求

let currentPage = 1;
let totalPages = 1;
let allValidKeys = [];
let isQuerying = false;

// 格式化数字显示
function formatNumber(num) {
    if (num === undefined || num === null) {
        return '0';
    }
    return new Intl.NumberFormat('zh-CN').format(num);
}

// 验证API KEY
async function validateKeys() {
    const keysText = document.getElementById('apiKeysInput').value;
    
    if (!keysText.trim()) {
        showMessage('请输入API KEY', 'warning');
        return;
    }
    
    try {
        showLoading('正在验证API KEY...');
        
        const response = await fetch('/api/validate-keys', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ keys_text: keysText })
        });
        
        const data = await response.json();
        
        if (data.error) {
            showMessage(data.error, 'error');
            return;
        }
        
        // 显示验证结果
        showValidationResults(data);
        
        // 保存有效的KEY
        allValidKeys = data.valid_keys;
        
        // 启用或禁用查询按钮
        const queryBtn = document.getElementById('queryBtn');
        if (allValidKeys.length > 0) {
            queryBtn.disabled = false;
            showMessage(`验证完成！发现 ${allValidKeys.length} 个有效KEY`, 'success');
        } else {
            queryBtn.disabled = true;
            showMessage('没有发现有效的API KEY', 'warning');
        }
        
    } catch (error) {
        showMessage('验证失败：' + error.message, 'error');
    } finally {
        hideLoading();
    }
}

// 显示验证结果
function showValidationResults(data) {
    const resultsDiv = document.getElementById('validationResults');
    const validCount = document.querySelector('#validCount span');
    const duplicateCount = document.querySelector('#duplicateCount span');
    const invalidCount = document.querySelector('#invalidCount span');
    
    validCount.textContent = data.valid_keys.length;
    duplicateCount.textContent = data.duplicates.length;
    invalidCount.textContent = data.invalid.length;
    
    resultsDiv.style.display = 'flex';
    
    // 添加高亮效果
    resultsDiv.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

// 开始查询
async function startQuery() {
    if (allValidKeys.length === 0) {
        showMessage('请先验证API KEY', 'warning');
        return;
    }
    
    if (isQuerying) {
        showMessage('正在查询中，请稍候...', 'info');
        return;
    }
    
    currentPage = 1;
    await queryBalances(currentPage);
}

// 查询指定页的余额
async function queryBalances(page) {
    if (isQuerying) return;
    
    isQuerying = true;
    
    try {
        showLoading(`正在查询第 ${page} 页余额...`);
        
        const response = await fetch('/api/query-balances', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                api_keys: allValidKeys,
                page: page,
                per_page: 10
            })
        });
        
        const result = await response.json();
        
        if (result.status === 'success') {
            displayResults(result.data);
            updatePagination(result.data);
            
            // 显示结果区域
            document.getElementById('resultsSection').style.display = 'block';
            document.getElementById('paginationSection').style.display = 'block';
            
            showMessage(`第 ${page} 页查询完成`, 'success');
        } else {
            showMessage(result.error || '查询失败', 'error');
        }
        
    } catch (error) {
        showMessage('查询失败：' + error.message, 'error');
    } finally {
        hideLoading();
        isQuerying = false;
    }
}

// 显示查询结果
function displayResults(data) {
    // 更新时间
    document.getElementById('updateTime').textContent = 
        `最后更新: ${data.update_time} | 第 ${data.page} 页，共 ${data.total_pages} 页 | 显示 ${data.current_page_keys}/${data.total_keys} 个KEY`;
    
    // 更新统计卡片
    updateStatsCards(data.totals);
    
    // 更新表格
    updateTable(data.data, data.totals);
}

// 更新统计卡片
function updateStatsCards(totals) {
    const statsCards = document.getElementById('statsCards');
    statsCards.innerHTML = `
        <div class="stat-card">
            <div class="label">💰 通用</div>
            <div class="value">${formatNumber(totals.total_balance1)}</div>
        </div>
        <div class="stat-card">
            <div class="label">🔹 GLM-4.6</div>
            <div class="value">${formatNumber(totals.total_balance2)}</div>
        </div>
        <div class="stat-card">
            <div class="label">🧩 GLM-4.5</div>
            <div class="value">${formatNumber(totals.total_balance3)}</div>
        </div>
        <div class="stat-card">
            <div class="label">🔸 GLM-4.5V</div>
            <div class="value">${formatNumber(totals.total_balance4)}</div>
        </div>
        <div class="stat-card">
            <div class="label">🔷 GLM-4.5Air</div>
            <div class="value">${formatNumber(totals.total_balance5)}</div>
        </div>
        <div class="stat-card">
            <div class="label">🔍 Search</div>
            <div class="value">${formatNumber(totals.total_balance6)}</div>
        </div>
        <div class="stat-card">
            <div class="label">🎬 CogV</div>
            <div class="value">${formatNumber(totals.total_balance7)}</div>
        </div>
    `;
}

// 更新表格
function updateTable(data, totals) {
    let tableHTML = `
        <table>
            <thead>
                <tr>
                    <th>ID</th>
                    <th>API Key</th>
                    <th class="number">通用</th>
                    <th class="number">GLM-4.6</th>
                    <th class="number">GLM-4.5</th>
                    <th class="number">GLM-4.5V</th>
                    <th class="number">GLM-4.5Air</th>
                    <th class="number">Search</th>
                    <th class="number">CogV</th>
                </tr>
            </thead>
            <tbody>
    `;
    
    data.forEach(item => {
        if (item.error) {
            tableHTML += `
                <tr>
                    <td>${item.id}</td>
                    <td class="key-cell" title="${item.key}">${item.key}</td>
                    <td colspan="7" class="error-row">❌ ${item.error}</td>
                </tr>
            `;
        } else {
            tableHTML += `
                <tr>
                    <td>${item.id}</td>
                    <td class="key-cell" title="${item.key}">${item.key}</td>
                    <td class="number">${formatNumber(item.total_balance1)}</td>
                    <td class="number">${formatNumber(item.total_balance2)}</td>
                    <td class="number">${formatNumber(item.total_balance3)}</td>
                    <td class="number">${formatNumber(item.total_balance4)}</td>
                    <td class="number">${formatNumber(item.total_balance5)}</td>
                    <td class="number">${formatNumber(item.total_balance6)}</td>
                    <td class="number">${formatNumber(item.total_balance7)}</td>
                </tr>
            `;
        }
    });
    
    tableHTML += `
            </tbody>
            <tfoot>
                <tr>
                    <td colspan="2">总计 (SUM)</td>
                    <td class="number">${formatNumber(totals.total_balance1)}</td>
                    <td class="number">${formatNumber(totals.total_balance2)}</td>
                    <td class="number">${formatNumber(totals.total_balance3)}</td>
                    <td class="number">${formatNumber(totals.total_balance4)}</td>
                    <td class="number">${formatNumber(totals.total_balance5)}</td>
                    <td class="number">${formatNumber(totals.total_balance6)}</td>
                    <td class="number">${formatNumber(totals.total_balance7)}</td>
                </tr>
            </tfoot>
        </table>
    `;
    
    document.getElementById('tableContent').innerHTML = tableHTML;
}

// 更新分页控件
function updatePagination(data) {
    currentPage = data.page;
    totalPages = data.total_pages;
    
    // 更新分页信息
    document.getElementById('paginationInfo').textContent = 
        `第 ${currentPage} 页，共 ${totalPages} 页`;
    
    // 更新页面选择器
    const pageSelect = document.getElementById('pageSelect');
    pageSelect.innerHTML = '';
    for (let i = 1; i <= totalPages; i++) {
        const option = document.createElement('option');
        option.value = i;
        option.textContent = i;
        if (i === currentPage) {
            option.selected = true;
        }
        pageSelect.appendChild(option);
    }
    
    // 更新按钮状态
    document.getElementById('prevBtn').disabled = currentPage <= 1;
    document.getElementById('nextBtn').disabled = currentPage >= totalPages;
}

// 分页控制函数
function previousPage() {
    if (currentPage > 1) {
        currentPage--;
        queryBalances(currentPage);
    }
}

function nextPage() {
    if (currentPage < totalPages) {
        currentPage++;
        queryBalances(currentPage);
    }
}

function goToPage() {
    const pageSelect = document.getElementById('pageSelect');
    const newPage = parseInt(pageSelect.value);
    if (newPage !== currentPage) {
        currentPage = newPage;
        queryBalances(currentPage);
    }
}

// 清空所有内容
function clearAll() {
    if (isQuerying) {
        showMessage('正在查询中，请稍后再试', 'warning');
        return;
    }
    
    // 清空输入框
    document.getElementById('apiKeysInput').value = '';
    
    // 隐藏验证结果
    document.getElementById('validationResults').style.display = 'none';
    
    // 禁用查询按钮
    document.getElementById('queryBtn').disabled = true;
    
    // 隐藏结果区域
    document.getElementById('resultsSection').style.display = 'none';
    document.getElementById('paginationSection').style.display = 'none';
    
    // 重置数据
    allValidKeys = [];
    currentPage = 1;
    totalPages = 1;
    
    showMessage('已清空所有内容', 'info');
}

// 显示加载遮罩
function showLoading(text = '加载中...') {
    const overlay = document.getElementById('loadingOverlay');
    const loadingText = document.getElementById('loadingText');
    loadingText.textContent = text;
    overlay.style.display = 'flex';
}

// 隐藏加载遮罩
function hideLoading() {
    document.getElementById('loadingOverlay').style.display = 'none';
}

// 显示消息提示
function showMessage(message, type = 'info') {
    // 创建消息元素
    const messageDiv = document.createElement('div');
    messageDiv.className = `message message-${type}`;
    messageDiv.textContent = message;
    
    // 添加样式
    messageDiv.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        padding: 12px 20px;
        border-radius: 8px;
        color: white;
        font-weight: 500;
        z-index: 10000;
        max-width: 300px;
        word-wrap: break-word;
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
        animation: slideIn 0.3s ease-out;
    `;
    
    // 根据类型设置背景色
    const colors = {
        success: '#28a745',
        error: '#dc3545',
        warning: '#ffc107',
        info: '#17a2b8'
    };
    messageDiv.style.background = colors[type] || colors.info;
    
    // 添加到页面
    document.body.appendChild(messageDiv);
    
    // 3秒后自动移除
    setTimeout(() => {
        messageDiv.style.animation = 'slideOut 0.3s ease-out';
        setTimeout(() => {
            if (messageDiv.parentNode) {
                messageDiv.parentNode.removeChild(messageDiv);
            }
        }, 300);
    }, 3000);
}

// 添加CSS动画
const style = document.createElement('style');
style.textContent = `
    @keyframes slideIn {
        from {
            transform: translateX(100%);
            opacity: 0;
        }
        to {
            transform: translateX(0);
            opacity: 1;
        }
    }
    
    @keyframes slideOut {
        from {
            transform: translateX(0);
            opacity: 1;
        }
        to {
            transform: translateX(100%);
            opacity: 0;
        }
    }
`;
document.head.appendChild(style);

// 页面加载完成后的初始化
document.addEventListener('DOMContentLoaded', function() {
    // 添加输入框自动验证
    const input = document.getElementById('apiKeysInput');
    input.addEventListener('input', function() {
        // 输入时重置验证结果
        document.getElementById('validationResults').style.display = 'none';
        document.getElementById('queryBtn').disabled = true;
        allValidKeys = [];
    });
    
    // 添加回车键支持
    input.addEventListener('keydown', function(e) {
        if (e.ctrlKey && e.key === 'Enter') {
            validateKeys();
        }
    });
    
    showMessage('欢迎使用智谱API余额查询工具！请输入API KEY后点击验证。', 'info');
});