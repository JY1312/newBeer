from datetime import datetime
from typing import List, Optional

from pydantic import BaseModel, ConfigDict


class ORMBase(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class SalesTagBase(ORMBase):
    label_cn: str
    label_en: Optional[str] = None


class SalesTagCreate(SalesTagBase):
    pass


class SalesTagUpdate(ORMBase):
    label_cn: Optional[str] = None
    label_en: Optional[str] = None


class SalesTagRead(SalesTagBase):
    id: int
    created_at: datetime
    updated_at: datetime


class ProductTagBase(ORMBase):
    label_cn: str
    label_en: Optional[str] = None


class ProductTagCreate(ProductTagBase):
    pass


class ProductTagUpdate(ORMBase):
    label_cn: Optional[str] = None
    label_en: Optional[str] = None


class ProductTagRead(ProductTagBase):
    id: int
    created_at: datetime
    updated_at: datetime


class DrinkBase(ORMBase):
    cn_name: str
    en_name: Optional[str] = None
    summary: Optional[str] = None
    hidden_summary: Optional[str] = None
    abv: Optional[float] = None
    category: Optional[str] = None
    sweetness: Optional[int] = None
    sourness: Optional[int] = None
    bitterness: Optional[int] = None
    price: float
    price: float
    image_key: Optional[str] = None
    is_in_stock: bool = True


class DrinkCreate(DrinkBase):
    pass


class DrinkUpdate(ORMBase):
    cn_name: Optional[str] = None
    en_name: Optional[str] = None
    summary: Optional[str] = None
    hidden_summary: Optional[str] = None
    abv: Optional[float] = None
    category: Optional[str] = None
    sweetness: Optional[int] = None
    sourness: Optional[int] = None
    bitterness: Optional[int] = None
    price: Optional[float] = None
    price: Optional[float] = None
    image_key: Optional[str] = None
    is_in_stock: Optional[bool] = None


class DrinkRead(DrinkBase):
    id: int
    created_at: datetime
    updated_at: datetime


class FoodBase(ORMBase):
    cn_name: str
    en_name: Optional[str] = None
    summary: Optional[str] = None
    hidden_summary: Optional[str] = None
    category: Optional[str] = None
    sweetness: Optional[int] = None
    sourness: Optional[int] = None
    bitterness: Optional[int] = None
    price: float
    price: float
    image_key: Optional[str] = None
    is_in_stock: bool = True


class FoodCreate(FoodBase):
    pass


class FoodUpdate(ORMBase):
    cn_name: Optional[str] = None
    en_name: Optional[str] = None
    summary: Optional[str] = None
    hidden_summary: Optional[str] = None
    category: Optional[str] = None
    sweetness: Optional[int] = None
    sourness: Optional[int] = None
    bitterness: Optional[int] = None
    price: Optional[float] = None
    price: Optional[float] = None
    image_key: Optional[str] = None
    is_in_stock: Optional[bool] = None


class FoodRead(FoodBase):
    id: int
    created_at: datetime
    updated_at: datetime


class DrinkSalesTagLink(ORMBase):
    drink_id: int
    sales_tag_id: int


class FoodSalesTagLink(ORMBase):
    food_id: int
    sales_tag_id: int


class DrinkProductTagLink(ORMBase):
    drink_id: int
    product_tag_id: int


class FoodProductTagLink(ORMBase):
    food_id: int
    product_tag_id: int


class ImageUploadUrlRequest(ORMBase):
    filename: str
    content_type: Optional[str] = None


class ImageUploadUrlResponse(ORMBase):
    upload_url: str
    object_key: str
    method: str = "PUT"
    expires_in: int


class ImageViewUrlResponse(ORMBase):
    url: str
    expires_in: int


class MenuPayload(ORMBase):
    drinks: List[DrinkRead]
    foods: List[FoodRead]
    sales_tags: List[SalesTagRead]
    product_tags: List[ProductTagRead]
    drink_sales_tags: List[DrinkSalesTagLink]
    food_sales_tags: List[FoodSalesTagLink]
    drink_product_tags: List[DrinkProductTagLink]
    food_product_tags: List[FoodProductTagLink]


class ChatMessage(ORMBase):
    role: str
    content: str


class ChatRequest(ORMBase):
    messages: List[ChatMessage]


class ChatResponse(ORMBase):
    reply: str
    session_id: str
