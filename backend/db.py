from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from config.settings import get_settings


settings = get_settings()

if not settings.database_url:
  raise RuntimeError(
    "数据库连接串未配置，请在 .env 中设置 DB_URL、DB_USERNAME、DB_PASSWORD，"
    "或直接设置 DATABASE_URL。"
  )


engine = create_engine(
  settings.database_url,
  pool_pre_ping=True,
)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


def get_db():
  """
  FastAPI 依赖：按请求提供一个数据库 Session。
  """

  db = SessionLocal()
  try:
    yield db
  finally:
    db.close()



