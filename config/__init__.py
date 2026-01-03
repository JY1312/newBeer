"""
全局配置模块。

约定：
- 在项目根目录维护一个 `.env` 文件，记录数据库、对象存储等敏感配置。
- `config.settings` 负责加载 `.env` 并提供统一的 Settings 对象。
- 其他代码通过 `from config.settings import get_settings` 读取配置。
"""

