import os
from typing import Optional

import oss2  # type: ignore

from config.settings import get_settings


settings = get_settings()


def _ensure_oss_config() -> None:
  if not (
    settings.oss_bucket
    and settings.oss_endpoint
    and settings.oss_access_key_id
    and settings.oss_access_key_secret
  ):
    raise RuntimeError(
      "OSS 未正确配置，请在 .env 中设置 "
      "OSS_BUCKET、OSS_ENDPOINT、OSS_ACCESS_KEY_ID、OSS_ACCESS_KEY_SECRET。"
    )


def _get_bucket() -> oss2.Bucket:
  _ensure_oss_config()
  auth = oss2.Auth(settings.oss_access_key_id, settings.oss_access_key_secret)
  return oss2.Bucket(auth, settings.oss_endpoint, settings.oss_bucket)


def build_menu_item_key(filename: str) -> str:
  """
  构造菜单图片在 OSS 中的 object key。

  约定：
  - 所有菜单图片都存放在 brew_images/menu_items/ 目录下。
  - 文件名使用原始扩展名 + 简单随机前缀，避免冲突。
  """

  from uuid import uuid4

  base_dir = "brew_images/menu_items"
  name = os.path.basename(filename or "").strip() or "image"
  _, ext = os.path.splitext(name)
  ext = ext or ".jpg"
  return f"{base_dir}/{uuid4().hex}{ext}"


def generate_upload_url(
  object_key: str,
  expires_in: int = 600,
  content_type: Optional[str] = None,
) -> str:
  """
  生成用于直传 OSS 的临时上传 URL（HTTP PUT）。
  """

  bucket = _get_bucket()
  headers = {}
  if content_type:
    headers["Content-Type"] = content_type
  return bucket.sign_url("PUT", object_key, expires_in, headers=headers)


def generate_view_url(
  object_key: str, expires_in: int = 1800, process: Optional[str] = None
) -> str:
  """
  生成用于访问图片的临时签名 URL（HTTP GET）。
  """

  bucket = _get_bucket()
  params = None
  if process:
    params = {"x-oss-process": process}
  return bucket.sign_url("GET", object_key, expires_in, params=params)

