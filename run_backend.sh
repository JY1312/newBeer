#!/usr/bin/env bash

# 启动麦落精酿后端（FastAPI + MySQL）
# - 配置统一放在项目根目录的 .env 里（参考 config/settings.py）

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]:-$0}")" && pwd)"
cd "$ROOT_DIR"

echo "使用 .env 作为配置来源（数据库、OSS 等）。"
echo "如果需要修改连接信息，请编辑：$ROOT_DIR/.env"
echo
echo "启动后端：uvicorn backend.main:app --reload"
echo

uvicorn backend.main:app --reload
