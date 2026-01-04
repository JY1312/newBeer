from typing import List, Optional

from fastapi import Depends, FastAPI, Header, HTTPException, Query, status
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session

from . import models, schemas, oss_utils
from .ai_service import call_ai
from .db import get_db
from .session_store import session_store


app = FastAPI(title="BrewBar Admin API")

# CORS 配置：本地前端联调用（用户端 + 管理端）
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://127.0.0.1:5500",
        "http://localhost:5500",
        "http://127.0.0.1:5501",
        "http://localhost:5501",
        "http://127.0.0.1:8000",
        "http://localhost:8000",
        "http://127.0.0.1:5600",
        "http://localhost:5600",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health", summary="健康检查")
def health():
    return {"status": "ok"}


@app.post("/chat", response_model=schemas.ChatResponse, summary="AI 多轮对话")
def chat(
    payload: schemas.ChatRequest,
    x_session_id: str = Header(None, alias="X-Session-Id"),
):
    if not x_session_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="缺少 X-Session-Id",
        )

    if not payload.messages:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="messages 不能为空",
        )

    prompt = payload.messages[-1].content.strip()
    if not prompt:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="message content 不能为空",
        )

    session_data = session_store.get_or_create(x_session_id)
    try:
        reply, new_session_id = call_ai(prompt, session_data.llm_session_id)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(exc),
        ) from exc
    except RuntimeError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=str(exc),
        ) from exc

    if new_session_id != session_data.llm_session_id:
        session_store.set_llm_session_id(x_session_id, new_session_id)

    return schemas.ChatResponse(reply=reply, session_id=new_session_id)


# ---- 销售标签 ----


@app.get(
    "/sales-tags",
    response_model=List[schemas.SalesTagRead],
    summary="列出所有销售标签",
)
def list_sales_tags(db: Session = Depends(get_db)):
    return db.query(models.SalesTag).order_by(models.SalesTag.id.asc()).all()


@app.post(
    "/sales-tags",
    response_model=schemas.SalesTagRead,
    status_code=status.HTTP_201_CREATED,
    summary="创建销售标签",
)
def create_sales_tag(
    payload: schemas.SalesTagCreate,
    db: Session = Depends(get_db),
):
    tag = models.SalesTag(**payload.model_dump())
    db.add(tag)
    db.commit()
    db.refresh(tag)
    return tag


@app.put(
    "/sales-tags/{tag_id}",
    response_model=schemas.SalesTagRead,
    summary="更新销售标签",
)
def update_sales_tag(
    tag_id: int,
    payload: schemas.SalesTagUpdate,
    db: Session = Depends(get_db),
):
    tag = db.query(models.SalesTag).get(tag_id)
    if not tag:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="标签不存在")
    update_data = payload.model_dump(exclude_unset=True)
    for key, value in update_data.items():
        setattr(tag, key, value)
    db.commit()
    db.refresh(tag)
    return tag


@app.delete(
    "/sales-tags/{tag_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="删除销售标签",
)
def delete_sales_tag(
    tag_id: int,
    db: Session = Depends(get_db),
):
    tag = db.query(models.SalesTag).get(tag_id)
    if not tag:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="标签不存在")
    db.delete(tag)
    db.commit()
    return None


# ---- 商品标签 ----


@app.get(
    "/product-tags",
    response_model=List[schemas.ProductTagRead],
    summary="列出所有商品标签",
)
def list_product_tags(db: Session = Depends(get_db)):
    return db.query(models.ProductTag).order_by(models.ProductTag.id.asc()).all()


@app.post(
    "/product-tags",
    response_model=schemas.ProductTagRead,
    status_code=status.HTTP_201_CREATED,
    summary="创建商品标签",
)
def create_product_tag(
    payload: schemas.ProductTagCreate,
    db: Session = Depends(get_db),
):
    tag = models.ProductTag(**payload.model_dump())
    db.add(tag)
    db.commit()
    db.refresh(tag)
    return tag


@app.put(
    "/product-tags/{tag_id}",
    response_model=schemas.ProductTagRead,
    summary="更新商品标签",
)
def update_product_tag(
    tag_id: int,
    payload: schemas.ProductTagUpdate,
    db: Session = Depends(get_db),
):
    tag = db.query(models.ProductTag).get(tag_id)
    if not tag:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="标签不存在")
    update_data = payload.model_dump(exclude_unset=True)
    for key, value in update_data.items():
        setattr(tag, key, value)
    db.commit()
    db.refresh(tag)
    return tag


@app.delete(
    "/product-tags/{tag_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="删除商品标签",
)
def delete_product_tag(
    tag_id: int,
    db: Session = Depends(get_db),
):
    tag = db.query(models.ProductTag).get(tag_id)
    if not tag:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="标签不存在")
    db.delete(tag)
    db.commit()
    return None


# ---- 饮品 ----


@app.get(
    "/drinks",
    response_model=List[schemas.DrinkRead],
    summary="列出饮品",
)
def list_drinks(
    category: Optional[str] = Query(default=None, description="分类过滤"),
    keyword: Optional[str] = Query(
        default=None, description="名称模糊搜索（中文/英文）"
    ),
    db: Session = Depends(get_db),
):
    query = db.query(models.Drink)
    if category:
        query = query.filter(models.Drink.category == category)
    if keyword:
        like = f"%{keyword}%"
        query = query.filter(
            (models.Drink.cn_name.like(like))
            | (models.Drink.en_name.like(like))
        )
    return query.order_by(models.Drink.id.asc()).all()


@app.get(
    "/drinks/{drink_id}",
    response_model=schemas.DrinkRead,
    summary="获取单个饮品",
)
def get_drink(
    drink_id: int,
    db: Session = Depends(get_db),
):
    drink = db.query(models.Drink).get(drink_id)
    if not drink:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="饮品不存在")
    return drink


@app.post(
    "/drinks",
    response_model=schemas.DrinkRead,
    status_code=status.HTTP_201_CREATED,
    summary="创建饮品",
)
def create_drink(
    payload: schemas.DrinkCreate,
    db: Session = Depends(get_db),
):
    drink = models.Drink(**payload.model_dump())
    db.add(drink)
    db.commit()
    db.refresh(drink)
    return drink


@app.put(
    "/drinks/{drink_id}",
    response_model=schemas.DrinkRead,
    summary="更新饮品",
)
def update_drink(
    drink_id: int,
    payload: schemas.DrinkUpdate,
    db: Session = Depends(get_db),
):
    drink = db.query(models.Drink).get(drink_id)
    if not drink:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="饮品不存在")
    update_data = payload.model_dump(exclude_unset=True)
    for key, value in update_data.items():
        setattr(drink, key, value)
    db.commit()
    db.refresh(drink)
    return drink


@app.delete(
    "/drinks/{drink_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="删除饮品",
)
def delete_drink(
    drink_id: int,
    db: Session = Depends(get_db),
):
    drink = db.query(models.Drink).get(drink_id)
    if not drink:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="饮品不存在")
    db.delete(drink)
    db.commit()
    return None


@app.get(
    "/menu",
    response_model=schemas.MenuPayload,
    summary="完整菜单与标签映射",
)
def get_menu(
    db: Session = Depends(get_db),
):
    drinks = db.query(models.Drink).order_by(models.Drink.id.asc()).all()
    foods = db.query(models.Food).order_by(models.Food.id.asc()).all()
    sales_tags = db.query(models.SalesTag).order_by(models.SalesTag.id.asc()).all()
    product_tags = (
        db.query(models.ProductTag).order_by(models.ProductTag.id.asc()).all()
    )
    drink_sales = db.query(models.DrinkSalesTag).all()
    food_sales = db.query(models.FoodSalesTag).all()
    drink_products = db.query(models.DrinkProductTag).all()
    food_products = db.query(models.FoodProductTag).all()

    return schemas.MenuPayload(
        drinks=drinks,
        foods=foods,
        sales_tags=sales_tags,
        product_tags=product_tags,
        drink_sales_tags=drink_sales,
        food_sales_tags=food_sales,
        drink_product_tags=drink_products,
        food_product_tags=food_products,
    )


# ---- 餐食 ----


@app.get(
    "/foods",
    response_model=List[schemas.FoodRead],
    summary="列出餐食",
)
def list_foods(
    category: Optional[str] = Query(default=None, description="分类过滤"),
    keyword: Optional[str] = Query(
        default=None, description="名称模糊搜索（中文/英文）"
    ),
    db: Session = Depends(get_db),
):
    query = db.query(models.Food)
    if category:
        query = query.filter(models.Food.category == category)
    if keyword:
        like = f"%{keyword}%"
        query = query.filter(
            (models.Food.cn_name.like(like))
            | (models.Food.en_name.like(like))
        )
    return query.order_by(models.Food.id.asc()).all()


@app.get(
    "/foods/{food_id}",
    response_model=schemas.FoodRead,
    summary="获取单个餐食",
)
def get_food(
    food_id: int,
    db: Session = Depends(get_db),
):
    food = db.query(models.Food).get(food_id)
    if not food:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="餐食不存在")
    return food


@app.post(
    "/foods",
    response_model=schemas.FoodRead,
    status_code=status.HTTP_201_CREATED,
    summary="创建餐食",
)
def create_food(
    payload: schemas.FoodCreate,
    db: Session = Depends(get_db),
):
    food = models.Food(**payload.model_dump())
    db.add(food)
    db.commit()
    db.refresh(food)
    return food


@app.put(
    "/foods/{food_id}",
    response_model=schemas.FoodRead,
    summary="更新餐食",
)
def update_food(
    food_id: int,
    payload: schemas.FoodUpdate,
    db: Session = Depends(get_db),
):
    food = db.query(models.Food).get(food_id)
    if not food:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="餐食不存在")
    update_data = payload.model_dump(exclude_unset=True)
    for key, value in update_data.items():
        setattr(food, key, value)
    db.commit()
    db.refresh(food)
    return food


@app.delete(
    "/foods/{food_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="删除餐食",
)
def delete_food(
    food_id: int,
    db: Session = Depends(get_db),
):
    food = db.query(models.Food).get(food_id)
    if not food:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="餐食不存在")
    db.delete(food)
    db.commit()
    return None


@app.get(
    "/foods/{food_id}/sales-tags",
    response_model=List[schemas.SalesTagRead],
    summary="获取餐食的销售标签",
)
def list_food_sales_tags_for_food(
    food_id: int,
    db: Session = Depends(get_db),
):
    food_exists = db.query(models.Food).get(food_id)
    if not food_exists:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="餐食不存在")

    query = (
        db.query(models.SalesTag)
        .join(
            models.FoodSalesTag,
            models.FoodSalesTag.sales_tag_id == models.SalesTag.id,
        )
        .filter(models.FoodSalesTag.food_id == food_id)
        .order_by(models.SalesTag.id.asc())
    )
    return query.all()


@app.get(
    "/foods/{food_id}/product-tags",
    response_model=List[schemas.ProductTagRead],
    summary="获取餐食的商品标签",
)
def list_food_product_tags_for_food(
    food_id: int,
    db: Session = Depends(get_db),
):
    food_exists = db.query(models.Food).get(food_id)
    if not food_exists:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="餐食不存在")

    query = (
        db.query(models.ProductTag)
        .join(
            models.FoodProductTag,
            models.FoodProductTag.product_tag_id == models.ProductTag.id,
        )
        .filter(models.FoodProductTag.food_id == food_id)
        .order_by(models.ProductTag.id.asc())
    )
    return query.all()


# ---- 关联表：销售标签 ----


@app.post(
    "/drink-sales-tags",
    response_model=schemas.DrinkSalesTagLink,
    status_code=status.HTTP_201_CREATED,
    summary="为饮品绑定销售标签",
)
def link_drink_sales_tag(
    payload: schemas.DrinkSalesTagLink,
    db: Session = Depends(get_db),
):
    link = models.DrinkSalesTag(
        drink_id=payload.drink_id,
        sales_tag_id=payload.sales_tag_id,
    )
    db.merge(link)
    db.commit()
    return payload


@app.delete(
    "/drink-sales-tags",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="为饮品解绑销售标签",
)
def unlink_drink_sales_tag(
    payload: schemas.DrinkSalesTagLink,
    db: Session = Depends(get_db),
):
    link = (
        db.query(models.DrinkSalesTag)
        .filter(
            models.DrinkSalesTag.drink_id == payload.drink_id,
            models.DrinkSalesTag.sales_tag_id == payload.sales_tag_id,
        )
        .first()
    )
    if link:
        db.delete(link)
        db.commit()
    return None


@app.post(
    "/food-sales-tags",
    response_model=schemas.FoodSalesTagLink,
    status_code=status.HTTP_201_CREATED,
    summary="为餐食绑定销售标签",
)
def link_food_sales_tag(
    payload: schemas.FoodSalesTagLink,
    db: Session = Depends(get_db),
):
    link = models.FoodSalesTag(
        food_id=payload.food_id,
        sales_tag_id=payload.sales_tag_id,
    )
    db.merge(link)
    db.commit()
    return payload


@app.delete(
    "/food-sales-tags",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="为餐食解绑销售标签",
)
def unlink_food_sales_tag(
    payload: schemas.FoodSalesTagLink,
    db: Session = Depends(get_db),
):
    link = (
        db.query(models.FoodSalesTag)
        .filter(
            models.FoodSalesTag.food_id == payload.food_id,
            models.FoodSalesTag.sales_tag_id == payload.sales_tag_id,
        )
        .first()
    )
    if link:
        db.delete(link)
        db.commit()
    return None


# ---- 关联表：商品标签 ----


@app.post(
    "/drink-product-tags",
    response_model=schemas.DrinkProductTagLink,
    status_code=status.HTTP_201_CREATED,
    summary="为饮品绑定商品标签",
)
def link_drink_product_tag(
    payload: schemas.DrinkProductTagLink,
    db: Session = Depends(get_db),
):
    link = models.DrinkProductTag(
        drink_id=payload.drink_id,
        product_tag_id=payload.product_tag_id,
    )
    db.merge(link)
    db.commit()
    return payload


@app.delete(
    "/drink-product-tags",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="为饮品解绑商品标签",
)
def unlink_drink_product_tag(
    payload: schemas.DrinkProductTagLink,
    db: Session = Depends(get_db),
):
    link = (
        db.query(models.DrinkProductTag)
        .filter(
            models.DrinkProductTag.drink_id == payload.drink_id,
            models.DrinkProductTag.product_tag_id == payload.product_tag_id,
        )
        .first()
    )
    if link:
        db.delete(link)
        db.commit()
    return None


@app.post(
    "/food-product-tags",
    response_model=schemas.FoodProductTagLink,
    status_code=status.HTTP_201_CREATED,
    summary="为餐食绑定商品标签",
)
def link_food_product_tag(
    payload: schemas.FoodProductTagLink,
    db: Session = Depends(get_db),
):
    link = models.FoodProductTag(
        food_id=payload.food_id,
        product_tag_id=payload.product_tag_id,
    )
    db.merge(link)
    db.commit()
    return payload


@app.delete(
    "/food-product-tags",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="为餐食解绑商品标签",
)
def unlink_food_product_tag(
    payload: schemas.FoodProductTagLink,
    db: Session = Depends(get_db),
):
    link = (
        db.query(models.FoodProductTag)
        .filter(
            models.FoodProductTag.food_id == payload.food_id,
            models.FoodProductTag.product_tag_id == payload.product_tag_id,
        )
        .first()
    )
    if link:
        db.delete(link)
        db.commit()
    return None


# ---- 图片上传与访问 ----


@app.post(
    "/images/upload-url",
    response_model=schemas.ImageUploadUrlResponse,
    summary="获取图片上传 URL（直传 OSS）",
)
def create_image_upload_url(
    payload: schemas.ImageUploadUrlRequest,
):
    if not payload.filename:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail="filename 不能为空"
        )
    object_key = oss_utils.build_menu_item_key(payload.filename)
    expires_in = 600
    try:
        upload_url = oss_utils.generate_upload_url(
            object_key,
            expires_in=expires_in,
            content_type=payload.content_type,
        )
    except RuntimeError as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(exc),
        ) from exc

    return schemas.ImageUploadUrlResponse(
        upload_url=upload_url,
        object_key=object_key,
        method="PUT",
        expires_in=expires_in,
    )


@app.get(
    "/images/view-url",
    response_model=schemas.ImageViewUrlResponse,
    summary="获取图片访问 URL（签名）",
)
def get_image_view_url(
    key: str = Query(..., description="图片 object key，即 image_key 字段"),
    size: str = Query(
        "full",
        description="图片尺寸：full=原图，thumb=列表缩略图",
    ),
):
    if not key:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail="key 不能为空"
        )
    expires_in = 1800
    try:
        process = None
        if size == "thumb":
            # 使用 OSS 图片处理生成较小的缩略图，减轻前端加载压力。
            process = "image/resize,w_480"
        url = oss_utils.generate_view_url(key, expires_in=expires_in, process=process)
    except RuntimeError as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(exc),
        ) from exc
    return schemas.ImageViewUrlResponse(url=url, expires_in=expires_in)
