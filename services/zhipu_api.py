"""
智谱API服务模块
处理与智谱API的交互和数据获取
"""

import concurrent.futures
import time
from datetime import datetime
from typing import Dict, List, Optional

import requests


class ZhipuAPIClient:
    """智谱API客户端"""

    TOTAL_BALANCE_KEYS = (
        "total_balance1",
        "total_balance2",
        "total_balance3",
        "total_balance4",
        "total_balance5",
        "total_balance6",
        "total_balance7",
    )

    # Bundle映射，兼容旧版与新版套餐编号
    BUNDLE_MAP = {
        "bundle_502": "total_balance1",  # 通用
        "bundle_793": "total_balance1",  # 通用（新版）
        "bundle_787": "total_balance2",  # GLM-4.6
        "bundle_664": "total_balance3",  # GLM-4.5
        "bundle_685": "total_balance4",  # GLM-4.5V
        "bundle_665": "total_balance5",  # GLM-4.5-Air
        "bundle_794": "total_balance5",  # GLM-4.5-Air（新版）
        "bundle_688": "total_balance6",  # Search
        "bundle_689": "total_balance7",  # 图片/视频 (CogV)
    }

    # 识别关键词，用于未知套餐编号的兜底判定
    FALLBACK_KEYWORDS = (
        ("total_balance4", ("glm-4.5v", "4.5v", "视觉")),
        ("total_balance5", ("glm-4.5-air", "4.5-air", "air")),
        ("total_balance2", ("glm-4.6", "4.6")),
        ("total_balance3", ("glm-4.5", "4.5")),
        ("total_balance6", ("search", "搜索")),
        ("total_balance7", ("cogv", "cogvideo", "图片", "视频")),
        ("total_balance1", ("通用", "general", "基础模型")),
    )

    def __init__(self):
        self.api_url = "https://bigmodel.cn/api/biz/tokenAccounts/list/my"
        self.session = requests.Session()
        self.session.headers.update(
            {
                "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"
            }
        )

    def validate_api_key(self, api_key: str) -> bool:
        """
        验证API KEY格式
        """
        if not api_key or not isinstance(api_key, str):
            return False

        # 基本格式检查：长度和结构
        parts = api_key.split(".")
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
                headers = {"authorization": f"Bearer {api_key}"}
                response = requests.get(self.api_url, headers=headers, timeout=10)

                if not response.ok:
                    return {
                        "id": key_id,
                        "key": self._mask_key(api_key),
                        "error": f"HTTP错误: {response.status_code}",
                    }

                api_data = response.json()
                balances = self._empty_balance_template()
                unmapped_packages = []

                for row in self._extract_rows(api_data):
                    balance_key = self._resolve_balance_slot(row)
                    balance_value = self._extract_balance_value(row)

                    if balance_key:
                        balances[balance_key] += balance_value
                    else:
                        unmapped_packages.append(
                            {
                                "token_no": row.get("tokenNo") or row.get("bundleNo"),
                                "balance": balance_value,
                                "name": row.get("resourcePackageName")
                                or row.get("suitableModel"),
                            }
                        )

                result = {
                    "id": key_id,
                    "key": self._mask_key(api_key),
                    **balances,
                }

                if unmapped_packages:
                    result["unmapped_packages"] = unmapped_packages

                return result

            except (requests.exceptions.Timeout, requests.exceptions.ConnectionError):
                if attempt == max_retries - 1:  # 最后一次重试
                    return {
                        "id": key_id,
                        "key": self._mask_key(api_key),
                        "error": f"请求失败（已重试{max_retries}次）",
                    }
                time.sleep(1 * (attempt + 1))  # 指数退避
                continue
            except requests.exceptions.HTTPError as e:
                return {
                    "id": key_id,
                    "key": self._mask_key(api_key),
                    "error": f"HTTP错误: {e.response.status_code}",
                }
            except requests.exceptions.RequestException as e:
                return {
                    "id": key_id,
                    "key": self._mask_key(api_key),
                    "error": f"请求失败: {str(e)}",
                }
            except (ValueError, KeyError) as e:
                return {
                    "id": key_id,
                    "key": self._mask_key(api_key),
                    "error": f"数据解析失败: {str(e)}",
                }
            except Exception:
                return {
                    "id": key_id,
                    "key": self._mask_key(api_key),
                    "error": "未知错误",
                }

        # 如果所有重试都失败
        return {
            "id": key_id,
            "key": self._mask_key(api_key),
            "error": f"请求失败（已重试{max_retries}次）",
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
        results.sort(key=lambda x: x["id"])

        # 计算统计信息
        valid_results = [r for r in results if not r.get("error")]
        totals = self._calculate_totals(valid_results)

        total_pages = (len(api_keys) + per_page - 1) // per_page

        return {
            "update_time": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
            "page": page,
            "per_page": per_page,
            "total_keys": len(api_keys),
            "total_pages": total_pages,
            "current_page_keys": len(page_keys),
            "totals": totals,
            "data": results,
        }

    def _extract_rows(self, api_data: Dict) -> List[Dict]:
        """
        从响应中提取套餐行，兼容新旧结构
        """
        if not isinstance(api_data, dict):
            return []

        rows = api_data.get("rows")
        if isinstance(rows, list):
            return rows

        data = api_data.get("data")
        if isinstance(data, dict):
            nested_rows = data.get("rows") or data.get("list")
            if isinstance(nested_rows, list):
                return nested_rows

        return []

    def _empty_balance_template(self) -> Dict[str, float]:
        """构建余额初始化字典"""
        return {key: 0 for key in self.TOTAL_BALANCE_KEYS}

    def _resolve_balance_slot(self, row: Dict) -> Optional[str]:
        """根据套餐信息匹配对应的余额字段"""
        identifiers = (
            row.get("tokenNo"),
            row.get("bundleNo"),
            row.get("bundleCode"),
            row.get("bundleId"),
        )

        for identifier in identifiers:
            if not identifier:
                continue
            slot = self.BUNDLE_MAP.get(str(identifier).lower())
            if slot:
                return slot

        # 兜底：根据套餐名称等描述信息判断
        descriptive_fields = (
            row.get("suitableModel"),
            row.get("resourcePackageName"),
            row.get("suitableScene"),
        )

        for field in descriptive_fields:
            if not field:
                continue
            text = str(field).lower()
            for slot, keywords in self.FALLBACK_KEYWORDS:
                if any(keyword in text for keyword in keywords):
                    return slot

        return None

    def _extract_balance_value(self, row: Dict) -> float:
        """提取套餐余额数值，优先使用可用余额字段"""
        for key in ("availableBalance", "tokenBalance", "balance", "remainAmount", "tokensMagnitude"):
            value = row.get(key)
            if value is None or value == "":
                continue

            if isinstance(value, (int, float)):
                return value

            if isinstance(value, str):
                stripped = value.strip()
                if not stripped:
                    continue
                try:
                    numeric = float(stripped)
                except ValueError:
                    continue
                return int(numeric) if numeric.is_integer() else numeric

        return 0

    def _calculate_totals(self, results: List[Dict]) -> Dict[str, float]:
        """
        计算所有有效结果的总额
        """
        totals = self._empty_balance_template()

        for result in results:
            for key in self.TOTAL_BALANCE_KEYS:
                totals[key] += result.get(key, 0)

        return totals
