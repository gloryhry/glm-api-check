// main.ts
import { serve } from "https://deno.land/std@0.182.0/http/server.ts";
import { format } from "https://deno.land/std@0.182.0/datetime/mod.ts";

// 将 HTML 内容作为模板字符串嵌入
const HTML_CONTENT = `
<!DOCTYPE html>
<html lang="zh-CN">
<head>
    <meta http-equiv="Content-Type" content="text/html; charset=UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>智谱 API 监控看板</title>
    <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Microsoft YaHei', sans-serif; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); min-height: 100vh; padding: 20px; }
        .container { max-width: 1400px; margin: 0 auto; background: white; border-radius: 16px; box-shadow: 0 20px 60px rgba(0, 0, 0, 0.3); overflow: hidden; }
        .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 30px; text-align: center; }
        .header h1 { font-size: 32px; margin-bottom: 10px; }
        .header .update-time { font-size: 14px; opacity: 0.9; }
        .stats-cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(120px, 1fr)); gap: 20px; padding: 30px; background: #f8f9fa; }
        .stat-card { background: white; border-radius: 12px; padding: 20px; text-align: center; box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1); transition: transform 0.3s ease, box-shadow 0.3s ease; }
        .stat-card:hover { transform: translateY(-5px); box-shadow: 0 4px 16px rgba(0, 0, 0, 0.15); }
        .stat-card .label { font-size: 13px; color: #6c757d; margin-bottom: 8px; font-weight: 500; }
        .stat-card .value { font-size: 24px; font-weight: bold; color: #667eea; }
        .table-container { padding: 0 30px 30px 30px; overflow-x: auto; }
        table { width: 100%; border-collapse: collapse; background: white; border-radius: 8px; overflow: hidden; }
        thead { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; }
        th { padding: 15px; text-align: left; font-weight: 600; font-size: 14px; white-space: nowrap; }
        th.number { text-align: right; }
        td { padding: 12px 15px; border-bottom: 1px solid #e9ecef; font-size: 14px; }
        td.number { text-align: right; font-family: 'Courier New', monospace; font-weight: 500; }
        td.error-row { color: #dc3545; text-align: center; }
        tbody tr:hover { background-color: #f8f9fa; }
        tbody tr:last-child td { border-bottom: none; }
        tfoot { background: #f8f9fa; font-weight: bold; }
        tfoot td { padding: 15px; border-top: 2px solid #667eea; border-bottom: none; }
        .key-cell { font-family: 'Courier New', monospace; font-size: 12px; color: #495057; max-width: 200px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .refresh-btn { position: fixed; bottom: 30px; right: 30px; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; border: none; border-radius: 50px; padding: 15px 30px; font-size: 16px; cursor: pointer; box-shadow: 0 4px 15px rgba(102, 126, 234, 0.4); transition: all 0.3s ease; display: flex; align-items: center; gap: 8px; }
        .refresh-btn:hover { transform: translateY(-2px); box-shadow: 0 6px 20px rgba(102, 126, 234, 0.6); }
        .refresh-btn:active { transform: translateY(0); }
        .loading { text-align: center; padding: 40px; color: #6c757d; }
        .error { text-align: center; padding: 40px; color: #dc3545; }
        @keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }
        .spinner { display: inline-block; width: 20px; height: 20px; border: 3px solid rgba(255, 255, 255, 0.3); border-radius: 50%; border-top-color: white; animation: spin 1s linear infinite; }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>🚀 智谱 API 监控看板</h1>
            <div class="update-time" id="updateTime">正在加载...</div>
        </div>

        <div class="stats-cards" id="statsCards">
            </div>

        <div class="table-container">
            <div id="tableContent">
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
                        </tbody>
                    <tfoot>
                         </tfoot>
                </table>
            </div>
        </div>
    </div>

    <button class="refresh-btn" onclick="loadData()">
        <span class="spinner" style="display: none;" id="spinner"></span>
        <span id="btnText">🔄 刷新数据</span>
    </button>

    <script>
        function formatNumber(num) {
            // Return 0 if num is undefined or null
            if (num === undefined || num === null) {
                return '0';
            }
            return new Intl.NumberFormat('zh-CN').format(num);
        }

        function loadData() {
            const spinner = document.getElementById('spinner');
            const btnText = document.getElementById('btnText');
            
            spinner.style.display = 'inline-block';
            btnText.textContent = '加载中...';

            fetch('/api/data?t=' + new Date().getTime())
                .then(response => {
                    if (!response.ok) {
                        throw new Error('无法加载数据: ' + response.statusText);
                    }
                    return response.json();
                })
                .then(data => {
                    if (data.error) {
                        throw new Error(data.error);
                    }
                    displayData(data);
                    spinner.style.display = 'none';
                    btnText.textContent = '🔄 刷新数据';
                })
                .catch(error => {
                    document.getElementById('tableContent').innerHTML = \`<div class="error">❌ 加载失败: \${error.message}</div>\`;
                    document.getElementById('updateTime').textContent = "加载失败";
                    spinner.style.display = 'none';
                    btnText.textContent = '🔄 刷新数据';
                });
        }

        function displayData(data) {
            document.getElementById('updateTime').textContent = \`最后更新: \${data.update_time} | 共 \${data.total_count} 个API Key\`;

            const statsCards = document.getElementById('statsCards');
            statsCards.innerHTML = \`
                <div class="stat-card"><div class="label">💰 通用</div><div class="value">\${formatNumber(data.totals.total_balance1)}</div></div>
                <div class="stat-card"><div class="label">🔹 GLM-4.6</div><div class="value">\${formatNumber(data.totals.total_balance2)}</div></div>
                <div class="stat-card"><div class="label">🧩 GLM-4.5</div><div class="value">\${formatNumber(data.totals.total_balance3)}</div></div>
                <div class="stat-card"><div class="label">🔸 GLM-4.5V</div><div class="value">\${formatNumber(data.totals.total_balance4)}</div></div>
                <div class="stat-card"><div class="label">🔷 GLM-4.5Air</div><div class="value">\${formatNumber(data.totals.total_balance5)}</div></div>
                <div class="stat-card"><div class="label">🔍 Search</div><div class="value">\${formatNumber(data.totals.total_balance6)}</div></div>
                <div class="stat-card"><div class="label">🎬 CogV</div><div class="value">\${formatNumber(data.totals.total_balance7)}</div></div>
            \`;

            let tableHTML = \`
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
                    <tbody>\`;

            data.data.forEach(item => {
                if (item.error) {
                    tableHTML += \`
                        <tr>
                            <td>\${item.id}</td>
                            <td class="key-cell" title="\${item.key}">\${item.key}</td>
                            <td colspan="7" class="error-row">加载失败: \${item.error}</td>
                        </tr>\`;
                } else {
                    tableHTML += \`
                        <tr>
                            <td>\${item.id}</td>
                            <td class="key-cell" title="\${item.key}">\${item.key}</td>
                            <td class="number">\${formatNumber(item.total_balance1)}</td>
                            <td class="number">\${formatNumber(item.total_balance2)}</td>
                            <td class="number">\${formatNumber(item.total_balance3)}</td>
                            <td class="number">\${formatNumber(item.total_balance4)}</td>
                            <td class="number">\${formatNumber(item.total_balance5)}</td>
                            <td class="number">\${formatNumber(item.total_balance6)}</td>
                            <td class="number">\${formatNumber(item.total_balance7)}</td>
                        </tr>\`;
                }
            });

            tableHTML += \`
                    </tbody>
                    <tfoot>
                        <tr>
                            <td colspan="2">总计 (SUM)</td>
                            <td class="number">\${formatNumber(data.totals.total_balance1)}</td>
                            <td class="number">\${formatNumber(data.totals.total_balance2)}</td>
                            <td class="number">\${formatNumber(data.totals.total_balance3)}</td>
                            <td class="number">\${formatNumber(data.totals.total_balance4)}</td>
                            <td class="number">\${formatNumber(data.totals.total_balance5)}</td>
                            <td class="number">\${formatNumber(data.totals.total_balance6)}</td>
                            <td class="number">\${formatNumber(data.totals.total_balance7)}</td>
                        </tr>
                    </tfoot>
                </table>\`;

            document.getElementById('tableContent').innerHTML = tableHTML;
        }

        document.addEventListener('DOMContentLoaded', loadData);
        setInterval(loadData, 60000);
    </script>
</body>
</html>
`;

/**
 * Mapping from Zhipu API's `tokenNo` to the keys used in the frontend.
 * This should be updated if Zhipu adds or changes these bundle identifiers.
 */
const BUNDLE_MAP: { [key: string]: string } = {
  "bundle_502": "total_balance1", // 通用
  "bundle_787": "total_balance2", // GLM-4.6
  "bundle_664": "total_balance3", // GLM-4.5 (NEW)
  "bundle_685": "total_balance4", // GLM-4.5V
  "bundle_665": "total_balance5", // GLM-4.5-Air
  "bundle_688": "total_balance6", // Search
  "bundle_689": "total_balance7", // 图片/视频 (CogV)
};

/**
 * Fetches data for a single API key.
 */
async function fetchApiKeyData(id: string, key: string) {
  try {
    const response = await fetch('https://bigmodel.cn/api/biz/tokenAccounts/list/my', {
      headers: { 'authorization': `Bearer ${key}` }
    });

    if (!response.ok) {
      console.error(`Error fetching data for key ID ${id}: ${response.statusText}`);
      return { id, key: `${key.substring(0, 4)}...`, error: `HTTP error! status: ${response.status}` };
    }

    const apiData = await response.json();
    const balances: { [key: string]: number } = {
      total_balance1: 0, total_balance2: 0, total_balance3: 0,
      total_balance4: 0, total_balance5: 0, total_balance6: 0, total_balance7: 0
    };

    if (apiData.rows) {
      for (const row of apiData.rows) {
        const balanceKey = BUNDLE_MAP[row.tokenNo];
        if (balanceKey) {
          balances[balanceKey] = (balances[balanceKey] || 0) + row.tokenBalance;
        }
      }
    }

    const maskedKey = `${key.substring(0, 4)}...${key.substring(key.length - 4)}`;
    return { id, key: maskedKey, ...balances };
  } catch (error) {
    console.error(`Failed to process key ID ${id}:`, error);
    return { id, key: `${key.substring(0, 4)}...`, error: 'Failed to fetch' };
  }
}

/**
 * Aggregates data from all configured API keys.
 */
async function getAggregatedData() {
  const apiKeysVar = Deno.env.get("API_KEYS");
  if (!apiKeysVar) {
    throw new Error("API_KEYS environment variable not set. Please provide keys in the format 'ID1:KEY1,ID2:KEY2'.");
  }

  const keyPairs = apiKeysVar.split(',').map(kv => {
    const parts = kv.split(':');
    if (parts.length !== 2 || !parts[0] || !parts[1]) {
      console.error(`Invalid API_KEY entry: ${kv}`);
      return null;
    }
    return { id: parts[0].trim(), key: parts[1].trim() };
  }).filter(Boolean) as { id: string; key: string }[];

  const results = await Promise.all(keyPairs.map(({ id, key }) => fetchApiKeyData(id, key)));

  const validResults = results.filter(r => !r.error);

  const totals = validResults.reduce((acc, res) => {
    Object.keys(acc).forEach(key => {
      acc[key as keyof typeof acc] += (res as any)[key] || 0;
    });
    return acc;
  }, {
    total_balance1: 0, total_balance2: 0, total_balance3: 0,
    total_balance4: 0, total_balance5: 0, total_balance6: 0, total_balance7: 0,
  });

  return {
    update_time: format(new Date(), "yyyy-MM-dd HH:mm:ss"),
    total_count: keyPairs.length,
    totals,
    data: results,
  };
}

/**
 * Main HTTP request handler.
 */
async function handler(req: Request): Promise<Response> {
  const url = new URL(req.url);

  if (url.pathname === "/") {
    return new Response(HTML_CONTENT, { 
      headers: { "Content-Type": "text/html; charset=utf-8" } 
    });
  }

  if (url.pathname === "/api/data") {
    try {
      const data = await getAggregatedData();
      return new Response(JSON.stringify(data), {
        headers: { "Content-Type": "application/json" },
      });
    } catch (error) {
      console.error(error);
      return new Response(JSON.stringify({ error: error.message }), {
        status: 500,
        headers: { "Content-Type": "application/json" },
      });
    }
  }

  return new Response("Not Found", { status: 404 });
}

console.log("Server running on http://localhost:8000");
serve(handler);```