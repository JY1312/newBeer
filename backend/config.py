"""
兼容层：保持原有 import 路径可用。

新代码请统一使用：
    from config.settings import get_settings
"""

from config.settings import Settings, get_settings  # noqa: F401



