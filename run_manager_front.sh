#!/usr/bin/env bash

# 启动管理后台前端（manager_front）

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]:-$0}")" && pwd)"
cd "$ROOT_DIR/manager_front"

PORT=5500

echo "管理前端地址：http://127.0.0.1:${PORT}/index.html"
echo

python -m http.server "${PORT}"

