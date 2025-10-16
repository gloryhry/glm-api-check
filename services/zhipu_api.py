"""
智谱API服务模块
处理与智谱API的交互和数据获取
"""

import requests
import concurrent.futures
import time
from typing import Dict, List, Optional
from datetime import datetime

class ZhipuAPIClient:
    """智谱API客户端"""
    
    # Bundle映射，与原TypeScript代码保持一致
    BUNDLE_MAP = {
        "bundle_502": "total_balance1",  # 通用
        "bundle_787": "total_balance2",  # GLM-4.6
        "bundle_664": "total_balance3",  # GLM-4.5
        "bundle_685": "total_balance4",  # GLM-4.5V
        "bundle_665": "total_balance5",  # GLM-4.5-Air
        "bundle_688": "total_balance6",  # Search
        "bundle_689": "total_balance7",  # 图片/视频 (CogV)
    }
    
    def __init__(self):
        self.api_url = "https://bigmodel.cn/api/biz/tokenAccounts/list/my"
        self.session = requests.Session()
        self.session.headers.update({
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
        })
    
    def validate_api_key(self, api_key: str) -> bool:
        """
        验证API KEY格式
        """
        if not api_key or not isinstance(api_key, str):
            return False
        
        # 基本格式检查：长度和结构
        parts = api_key.split('.')
        if len(parts) != 2:
            return False
        
        if len(parts[0]) != 32 or len(parts[1]) != 16:
            return False
        
        return True
    
    def fetch_single_balance(self, api_key: str, key_id: int, max_retries: int = 3) -> Dict:
        """
        查询单个API KEY的余额，支持重试机制
        """
        for attempt in range(max_retries):
            try:
                headers = {'authorization': f'Bearer {api_key}'}
                response = requests.get(self.api_url, headers=headers, timeout=10)
                
                if not response.ok:
                    return {
                        'id': key_id,
                        'key': self._mask_key(api_key),
                        'error': f'HTTP错误: {response.status_code}'
                    }
                
                api_data = response.json()
                balances = {
                    'total_balance1': 0, 'total_balance2': 0, 'total_balance3': 0,
                    'total_balance4': 0, 'total_balance5': 0, 'total_balance6': 0, 'total_balance7': 0
                }
                
                if api_data.get('rows'):
                    for row in api_data['rows']:
                        balance_key = self.BUNDLE_MAP.get(row.get('tokenNo'))
                        if balance_key:
                            balances[balance_key] = balances.get(balance_key, 0) + row.get('tokenBalance', 0)
                
                return {
                    'id': key_id,
                    'key': self._mask_key(api_key),
                    **balances
                }
                
            except (requests.exceptions.Timeout, requests.exceptions.ConnectionError):
                if attempt == max_retries - 1:  # 最后一次重试
                    return {
                        'id': key_id,
                        'key': self._mask_key(api_key),
                        'error': f'请求失败（已重试{max_retries}次）'
                    }
                time.sleep(1 * (attempt + 1))  # 指数退避
                continue
            except requests.exceptions.HTTPError as e:
                return {
                    'id': key_id,
                    'key': self._mask_key(api_key),
                    'error': f'HTTP错误: {e.response.status_code}'
                }
            except requests.exceptions.RequestException as e:
                return {
                    'id': key_id,
                    'key': self._mask_key(api_key),
                    'error': f'请求失败: {str(e)}'
                }
            except (ValueError, KeyError) as e:
                return {
                    'id': key_id,
                    'key': self._mask_key(api_key),
                    'error': f'数据解析失败: {str(e)}'
                }
            except Exception:
                return {
                    'id': key_id,
                    'key': self._mask_key(api_key),
                    'error': f'未知错误'
                }
        
        # 如果所有重试都失败
        return {
            'id': key_id,
            'key': self._mask_key(api_key),
            'error': f'请求失败（已重试{max_retries}次）'
        }
    
    def _mask_key(self, api_key: str) -> str:
        """
        遮蔽API KEY，只显示前4位和后4位
        """
        if len(api_key) < 8:
            return api_key[:4] + "..."
        return f"{api_key[:4]}...{api_key[-4:]}"
    
    def query_balances_batch(self, api_keys: List[str], page: int = 1, per_page: int = 10) -> Dict:
        """
        批量查询API KEY余额（分页）
        """
        start_index = (page - 1) * per_page
        end_index = start_index + per_page
        page_keys = api_keys[start_index:end_index]
        
        results = []
        
        # 使用线程池并发查询
        with concurrent.futures.ThreadPoolExecutor(max_workers=5) as executor:
            future_to_key = {
                executor.submit(self.fetch_single_balance, key, start_index + i + 1): key
                for i, key in enumerate(page_keys)
            }
            
            for future in concurrent.futures.as_completed(future_to_key):
                result = future.result()
                results.append(result)
        
        # 按ID排序
        results.sort(key=lambda x: x['id'])
        
        # 计算统计信息
        valid_results = [r for r in results if not r.get('error')]
        totals = self._calculate_totals(valid_results)
        
        total_pages = (len(api_keys) + per_page - 1) // per_page
        
        return {
            'update_time': datetime.now().strftime('%Y-%m-%d %H:%M:%S'),
            'page': page,
            'per_page': per_page,
            'total_keys': len(api_keys),
            'total_pages': total_pages,
            'current_page_keys': len(page_keys),
            'totals': totals,
            'data': results
        }
    
    def _calculate_totals(self, results: List[Dict]) -> Dict:
        """
        计算所有有效结果的总额
        """
        totals = {
            'total_balance1': 0, 'total_balance2': 0, 'total_balance3': 0,
            'total_balance4': 0, 'total_balance5': 0, 'total_balance6': 0, 'total_balance7': 0
        }
        
        for result in results:
            for key in totals:
                totals[key] += result.get(key, 0)
        
        return totals