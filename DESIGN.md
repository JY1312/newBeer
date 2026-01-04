# 设计基线（无登录、Session ID 驱动，单店版本）

## 目标与边界
- 场景：自家酒吧单店部署，小规模访问，无复杂分布式需求。
- 顾客无需登录；仅用 Session ID 识别同一会话。
- 支持购物车/清单与预订单（不接支付）；AI 聊天需保持多轮。
- 简化依赖：前后端保持无状态，用 Session ID 识别请求；服务单机即可，能跑就行。

## Session 设计（简化）
- 生成方式：前端首次访问直接生成 UUID v4，存 `localStorage`，所有请求带 `X-Session-Id`。
- 生命周期：24h TTL 无需持久化；长时间无请求可直接失效，前端收到 401/410 后重置。
- 传输：建议全站 HTTPS；如需 cookie 可用 `SameSite=Lax`，但默认走请求头即可。
- 日志：不要落明文 Session；仅在调试时短期打印。

## 数据策略（轻量）
- 购物车/清单：前端 `localStorage` 为主，结构 `{ items: [{skuId, qty, note}], updatedAt }`；可选每次变更用 `PUT /cart` 持久化到内存/文件（单机即可），方便后台查看。
- AI 聊天：存储方案待定（内存/文件/DB 都可），先约定接口用 Session ID 取上下文；具体落地后再定。
- 菜单数据：静态文件或内存缓存；每日更新时直接替换 JSON/重启服务。

## 极简 API 草案（可选用）
- `GET /menu`：返回菜单列表（可长时间缓存，见下文「当前实现 /menu」）。
- `GET /cart` / `PUT /cart`：按 Session ID 读写购物车（数量、备注）。
- `POST /orders/intent`：提交预订单/占座请求；不做支付与库存复杂校验。
- `POST /chat`：`{messages: [{role, content}]}`，服务器用 Session ID 取上下文生成回复（上下文存储介质待定）。

## AI 多轮聊天
- 存储：介质未定（内存/文件/DB 视后续需求选择）；可做简单摘要截断。
- 限制：设置最大 token/消息条数与请求超时，避免卡死；单店可不做复杂内容安全，仅保留自用日志。

## 购物车与预订单约束
- 无支付，仅生成意向单；金额为参考价。
- 校验：仅做基础校验（空菜品、负数、超出目录时直接报错）；无需幂等键。

## 客户端行为
- 首次访问生成/读取 Session ID。
- 所有请求带 `X-Session-Id`；出现过期/缺失响应时自动重置 Session 并清空购物车。
- 离线/弱网：购物车先写本地，网络通了再同步（如果启用 `/cart`）。

## 运维提示（单机）
- 单进程即可；无需 Redis 等外部存储。
- 文件持久化（若启用）：简单的 JSON 文件即可，定期备份。
- 图片链接尽快换成自有存储的 HTTPS，以防外链失效。

## 数据表设计（SQL 草案，MySQL 8 语法）
- 分拆饮品表与餐食表；销售标签与商品标签拆成独立表，通过中间表多对多关联。
- 可选字段允许 NULL；甜/酸/苦度用 0-5 检查约束；时间戳默认当前时间并自动更新；新增图片存储 key 字段。
- 销售标签示例：`new`(上新)、`classic`(经典)、`hot`(热销)；商品标签示例：`fruity`(果味) 等，后续可自行扩展或预置。

```sql
-- 销售标签
CREATE TABLE sales_tags (
  id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '主键 ID',
  label_cn    VARCHAR(64) NOT NULL COMMENT '中文标签名',
  label_en    VARCHAR(128) COMMENT '英文标签名',
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  updated_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
  PRIMARY KEY (id)
) ENGINE=InnoDB COMMENT='销售标签';

-- 商品标签
CREATE TABLE product_tags (
  id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '主键 ID',
  label_cn    VARCHAR(64) NOT NULL COMMENT '中文标签名',
  label_en    VARCHAR(128) COMMENT '英文标签名',
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  updated_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
  PRIMARY KEY (id)
) ENGINE=InnoDB COMMENT='商品标签';

-- 饮品
CREATE TABLE drinks (
  id              BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '主键 ID',
  cn_name         VARCHAR(120) NOT NULL COMMENT '中文名称',
  en_name         VARCHAR(120) COMMENT '英文名称',
  summary         TEXT COMMENT '对外简介文案',
  hidden_summary  TEXT COMMENT '内部备注/隐藏说明',
  abv             DECIMAL(4,2) COMMENT '酒精度（%）',
  category        VARCHAR(64) COMMENT '分类，例如啤酒/特调/无酒精',
  sweetness       TINYINT CHECK (sweetness BETWEEN 0 AND 5) COMMENT '甜度 0-5',
  sourness        TINYINT CHECK (sourness BETWEEN 0 AND 5) COMMENT '酸度 0-5',
  bitterness      TINYINT CHECK (bitterness BETWEEN 0 AND 5) COMMENT '苦度 0-5',
  price           DECIMAL(10,2) NOT NULL COMMENT '单价，含税价格',
  image_key       VARCHAR(512) COMMENT '展示图片存储 key',
  created_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  updated_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
  PRIMARY KEY (id)
) ENGINE=InnoDB COMMENT='饮品';

-- 餐食
CREATE TABLE foods (
  id              BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '主键 ID',
  cn_name         VARCHAR(120) NOT NULL COMMENT '中文名称',
  en_name         VARCHAR(120) COMMENT '英文名称',
  summary         TEXT COMMENT '对外简介文案',
  hidden_summary  TEXT COMMENT '内部备注/隐藏说明',
  category        VARCHAR(64) COMMENT '分类，例如小食/主食/甜品',
  sweetness       TINYINT CHECK (sweetness BETWEEN 0 AND 5) COMMENT '甜度 0-5',
  sourness        TINYINT CHECK (sourness BETWEEN 0 AND 5) COMMENT '酸度 0-5',
  bitterness      TINYINT CHECK (bitterness BETWEEN 0 AND 5) COMMENT '苦度 0-5',
  price           DECIMAL(10,2) NOT NULL COMMENT '单价，含税价格',
  image_key       VARCHAR(512) COMMENT '展示图片存储 key',
  created_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  updated_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
  PRIMARY KEY (id)
) ENGINE=InnoDB COMMENT='餐食';

-- 多对多：销售标签关联
CREATE TABLE drink_sales_tags (
  drink_id     BIGINT UNSIGNED NOT NULL COMMENT '饮品 ID，对应 drinks.id',
  sales_tag_id BIGINT UNSIGNED NOT NULL COMMENT '销售标签 ID，对应 sales_tags.id',
  PRIMARY KEY (drink_id, sales_tag_id)
) ENGINE=InnoDB COMMENT='饮品与销售标签关联';

CREATE TABLE food_sales_tags (
  food_id      BIGINT UNSIGNED NOT NULL COMMENT '餐食 ID，对应 foods.id',
  sales_tag_id BIGINT UNSIGNED NOT NULL COMMENT '销售标签 ID，对应 sales_tags.id',
  PRIMARY KEY (food_id, sales_tag_id)
) ENGINE=InnoDB COMMENT='餐食与销售标签关联';

-- 多对多：商品标签关联
CREATE TABLE drink_product_tags (
  drink_id       BIGINT UNSIGNED NOT NULL COMMENT '饮品 ID，对应 drinks.id',
  product_tag_id BIGINT UNSIGNED NOT NULL COMMENT '商品标签 ID，对应 product_tags.id',
  PRIMARY KEY (drink_id, product_tag_id)
) ENGINE=InnoDB COMMENT='饮品与商品标签关联';

CREATE TABLE food_product_tags (
  food_id        BIGINT UNSIGNED NOT NULL COMMENT '餐食 ID，对应 foods.id',
  product_tag_id BIGINT UNSIGNED NOT NULL COMMENT '商品标签 ID，对应 product_tags.id',
  PRIMARY KEY (food_id, product_tag_id)
) ENGINE=InnoDB COMMENT='餐食与商品标签关联';
```

## 当前实现架构概览

- 后端：FastAPI + SQLAlchemy + MySQL（阿里云 RDS）。
  - 代码目录：`backend/`
  - 配置统一由 `config/settings.py` 读取 `.env`：
    - 数据库：`DB_URL`（JDBC 风格）、`DB_USERNAME`、`DB_PASSWORD` → 自动拼出 `mysql+pymysql://...`。
    - OSS：`OSS_BUCKET`、`OSS_ENDPOINT`、`OSS_HOST`、`OSS_ACCESS_KEY_ID`、`OSS_ACCESS_KEY_SECRET`。
  - 数据访问：`backend/models.py`（ORM）、`backend/db.py`（Session 管理）。
  - AI 对话：`backend/ai_service.py`（DashScope 调用）、`backend/session_store.py`（用户会话映射，内存 + TTL + LRU 上限 2000）。
- 前端：
  - 用户端菜单：`usr_front/`
    - 纯静态 `index.html + styles.css + app.js`，浏览器直接请求后端 API。
    - 功能：饮品/餐食切换、标签筛选、卡片列表、详情抽屉。
  - 管理后台：`manager_front/`
    - 纯静态 `index.html + styles.css + app.js`。
    - 功能：饮品/餐食 CRUD、销售标签/商品标签管理、多对多关联管理、图片上传（直传 OSS）。
  - OSS 调试页：`test/`
    - `test/index.html + test_app.js`，用于单独验证图片上传/查看逻辑。
- 启动脚本：
  - `run_backend.sh`：在项目根目录下启动 FastAPI（使用 `.env` 配置）。
  - `run_manager_front.sh`：在 `manager_front` 下启动一个静态文件服务。

## 后端 API（当前实现）

### 基础与菜单

- `GET /health`
  - 健康检查，返回 `{"status": "ok"}`。
- `GET /menu`
  - 返回完整菜单与标签映射，结构为：
    ```jsonc
    {
      "drinks": [DrinkRead...],
      "foods": [FoodRead...],
      "sales_tags": [SalesTagRead...],
      "product_tags": [ProductTagRead...],
      "drink_sales_tags": [{"drink_id": 1, "sales_tag_id": 2}, ...],
      "food_sales_tags": [{"food_id": 1, "sales_tag_id": 3}, ...],
      "drink_product_tags": [{"drink_id": 1, "product_tag_id": 4}, ...],
      "food_product_tags": [{"food_id": 1, "product_tag_id": 5}, ...]
    }
    ```
  - 用户端菜单用这个接口一次性获取所有数据并在前端组装。

### AI 多轮对话

- `POST /chat`
  - 请求头：`X-Session-Id`
  - 请求体：
    ```jsonc
    { "messages": [{ "role": "user", "content": "..." }] }
    ```
  - 返回：
    ```jsonc
    { "reply": "...", "session_id": "dashscope_session_id" }
    ```
  - 说明：
    - 使用 DashScope Application 会话；服务端会存 `user_session_id -> llm_session_id` 映射。
    - 如果 DashScope 返回新的 `session_id`，服务端会自动更新映射。

### 标签与菜单 CRUD

- 销售标签 `sales_tags`：
  - `GET /sales-tags`：列表。
  - `POST /sales-tags`：创建（字段：`label_cn`, `label_en?`）。
  - `PUT /sales-tags/{id}`：更新。
  - `DELETE /sales-tags/{id}`：删除。
- 商品标签 `product_tags`：
  - `GET /product-tags` / `POST /product-tags` / `PUT /product-tags/{id}` / `DELETE /product-tags/{id}`。
- 饮品 `drinks`：
  - `GET /drinks?category=&keyword=`：列表，支持分类和中英文名称模糊查询。
  - `GET /drinks/{id}`：详情。
  - `POST /drinks`：创建。
  - `PUT /drinks/{id}`：更新。
  - `DELETE /drinks/{id}`：删除。
- 餐食 `foods`：
  - `GET /foods?category=&keyword=` / `GET /foods/{id}` / `POST /foods` / `PUT /foods/{id}` / `DELETE /foods/{id}`。

### 标签关联关系

- 饮品与销售标签：
  - `POST /drink-sales-tags`：`{drink_id, sales_tag_id}` 绑定关系（幂等）。
  - `DELETE /drink-sales-tags`：解绑。
  - `GET /drinks/{id}/sales-tags`：获取某饮品的销售标签列表。
- 餐食与销售标签：
  - `POST /food-sales-tags` / `DELETE /food-sales-tags`。
  - `GET /foods/{id}/sales-tags`。
- 饮品与商品标签：
  - `POST /drink-product-tags` / `DELETE /drink-product-tags`。
  - `GET /drinks/{id}/product-tags`。
- 餐食与商品标签：
  - `POST /food-product-tags` / `DELETE /food-product-tags`。
  - `GET /foods/{id}/product-tags`。

### 图片上传与访问（OSS）

- 上传：
  - `POST /images/upload-url`
    - 请求体：`{ "filename": string, "content_type": string? }`
    - 返回：
      ```jsonc
      {
        "upload_url": "带签名的临时 PUT URL",
        "object_key": "brew_images/menu_items/....jpg",
        "method": "PUT",
        "expires_in": 600
      }
      ```
    - 管理后台拿到 `upload_url` 后，浏览器直接 `PUT` 文件到 OSS；成功后把 `object_key` 写入 DB 的 `image_key` 字段。
- 访问：
  - `GET /images/view-url?key=<image_key>&size=thumb|full`
    - `size=thumb`：列表页用的缩略图，后端通过 `x-oss-process=image/resize,w_480` 生成压缩图。
    - `size=full`：原图（目前详情也可复用 thumb）。
    - 返回：`{ "url": "可直接作为 <img src> 的签名地址", "expires_in": 1800 }`。

## 前端交互约定（当前实现）

### 用户端菜单（`usr_front`）

- 首屏行为：
  - 首先调用 `GET /menu` 拿到完整菜单、标签和关联关系。
  - 将标签拆成：
    - 销售标签（商业标签，用于卡片左上角、筛选）。
    - 商品标签（非商业标签，用于筛选）。
- 顶部过滤：
  - 第一行 chips：`饮品 / 餐食` → 切换 `section`。
  - 第二行 chips：`全部 + 所有销售标签 + 所有商品标签`。
    - 点击某标签时，仅保留关联了该标签的饮品/餐食。
- 卡片：
  - 左上角小 pill：显示第一个销售标签的中文名（如果有）。
  - 图片：
    - 优先使用 `image_key` 通过 `GET /images/view-url?size=thumb` 获取的缩略图 URL。
    - 若没有 `image_key`，可以回退到默认占位图（后续可在 `app.js` 内扩展）。
- 详情抽屉：
  - 展示名称、价格、风味（由甜/酸/苦度拼合）、简介、搭配文案等。

### 管理后台（`manager_front`）

- 菜单维护：
  - 左侧为表单（饮品 / 餐食），右侧为列表。
  - 行点击 → 填充表单 → 支持更新与删除。
- 标签维护与关联：
  - 单独的标签页创建销售标签与商品标签（只填中文名，ID 自增，不再需要 code）。
  - 在饮品/餐食编辑表单内，展示两组 chips：
    - 销售标签 chips。
    - 商品标签 chips。
  - 点击 chip：调用对应的 `POST`/`DELETE` 接口绑定/解绑。
  - 页面初始化时会自动选中第一条饮品/餐食并拉取其标签关联，chips 首次进入就能展示真实标签。
- 图片上传：
  - 在饮品、餐食表单内的「上传图片」控件：
    - 选择文件 → 点「上传并填充 key」：
      1. 调 `POST /images/upload-url` 拿 `upload_url + object_key`。
      2. 浏览器直传 OSS。
      3. 上传成功后，把 `object_key` 写入隐藏字段 `image_key`，并对已有记录自动发送一次 `PUT /drinks/{id}` / `/foods/{id}` 更新 DB。
  - `image_key` 不在 UI 中展示，仅内部使用。

## 运行与配置

- 配置文件：
  - `.env`（开发机）：
    - `DB_URL` / `DB_USERNAME` / `DB_PASSWORD`。
    - `OSS_BUCKET` / `OSS_ENDPOINT` / `OSS_HOST` / `OSS_ACCESS_KEY_ID` / `OSS_ACCESS_KEY_SECRET`。
  - `config/settings.py` 负责加载 `.env` 并构造 `Settings` 对象，所有后端代码从此处读取配置。
- 启动：
  - 后端：`bash run_backend.sh`（默认监听 `127.0.0.1:8000`）。
  - 管理后台前端：`bash run_manager_front.sh` → `http://127.0.0.1:5500/index.html`。
  - 用户端前端：在 `usr_front` 下跑静态服务（例如 `python -m http.server 5501`）→ `http://127.0.0.1:5501/index.html`。
