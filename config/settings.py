import os
from functools import lru_cache
from pathlib import Path
from typing import Optional
from urllib.parse import quote_plus


def _load_dotenv() -> None:
  """
  轻量级 .env 加载器：
  - 只在当前进程内生效，不修改全局 shell 环境。
  - KEY=VALUE 格式，支持用引号包裹 value。
  - 已存在于 os.environ 的 key 不会被覆盖，便于在生产环境用系统环境变量覆盖本地 .env。
  """
  root = Path(__file__).resolve().parents[1]
  env_path = root / ".env"
  if not env_path.exists():
    return

  for line in env_path.read_text(encoding="utf-8").splitlines():
    line = line.strip()
    if not line or line.startswith("#") or "=" not in line:
      continue

    key, value = line.split("=", 1)
    key = key.strip()
    value = value.strip()

    if not key:
      continue

    # 去掉成对的引号
    if len(value) >= 2 and value[0] == value[-1] and value[0] in ("'", '"'):
      value = value[1:-1]

    if key not in os.environ:
      os.environ[key] = value


_load_dotenv()


class Settings:
  """
  应用配置（从 .env / 环境变量读取）。

  数据库部分优先使用：
  - DB_URL（JDBC 风格，例如 jdbc:mysql://host:3306/db）
  - DB_USERNAME
  - DB_PASSWORD
  自动转换为 SQLAlchemy 需要的 DATABASE_URL：
  - mysql+pymysql://user:encoded_pass@host:3306/db?charset=utf8mb4
  若三者缺失，则回退使用已有的 DATABASE_URL。
  """

  def __init__(self) -> None:
    raw_db_url = os.getenv("DB_URL", "").strip()
    db_username = os.getenv("DB_USERNAME", "").strip()
    db_password = os.getenv("DB_PASSWORD", "")

    database_url = os.getenv("DATABASE_URL", "").strip()

    host_port_db = ""
    if raw_db_url:
      prefix = "jdbc:mysql://"
      if raw_db_url.startswith(prefix):
        host_port_db = raw_db_url[len(prefix) :]
      else:
        host_port_db = raw_db_url
      host_port_db = host_port_db.split("?", 1)[0].strip("/")

    if host_port_db and db_username and db_password:
      encoded_pwd = quote_plus(db_password)
      database_url = (
        f"mysql+pymysql://{db_username}:{encoded_pwd}@{host_port_db}"
        "?charset=utf8mb4"
      )

    self.db_url: str = raw_db_url
    self.db_username: str = db_username
    self.db_password: str = db_password
    self.database_url: str = database_url

    self.oss_bucket: Optional[str] = os.getenv("OSS_BUCKET") or None
    self.oss_endpoint: Optional[str] = os.getenv("OSS_ENDPOINT") or None
    self.oss_host: Optional[str] = os.getenv("OSS_HOST") or None
    self.oss_access_key_id: Optional[str] = os.getenv("OSS_ACCESS_KEY_ID") or None
    self.oss_access_key_secret: Optional[str] = os.getenv(
      "OSS_ACCESS_KEY_SECRET"
    ) or None

    self.app_name: str = "BrewBar Admin API"


@lru_cache
def get_settings() -> Settings:
  """
  获取全局唯一的配置实例。
  """

  return Settings()


