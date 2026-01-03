from datetime import datetime

from sqlalchemy import (
    BigInteger,
    Column,
    DateTime,
    DECIMAL,
    Integer,
    String,
    String,
    Text,
    Boolean,
)
from sqlalchemy.orm import declarative_base


Base = declarative_base()


class SalesTag(Base):
    __tablename__ = "sales_tags"

    id = Column(BigInteger, primary_key=True, autoincrement=True)
    label_cn = Column(String(64), nullable=False)
    label_en = Column(String(128), nullable=True)
    created_at = Column(
        DateTime, nullable=False, default=datetime.utcnow
    )
    updated_at = Column(
        DateTime, nullable=False, default=datetime.utcnow, onupdate=datetime.utcnow
    )


class ProductTag(Base):
    __tablename__ = "product_tags"

    id = Column(BigInteger, primary_key=True, autoincrement=True)
    label_cn = Column(String(64), nullable=False)
    label_en = Column(String(128), nullable=True)
    created_at = Column(
        DateTime, nullable=False, default=datetime.utcnow
    )
    updated_at = Column(
        DateTime, nullable=False, default=datetime.utcnow, onupdate=datetime.utcnow
    )


class Drink(Base):
    __tablename__ = "drinks"

    id = Column(BigInteger, primary_key=True, autoincrement=True)
    cn_name = Column(String(120), nullable=False)
    en_name = Column(String(120), nullable=True)
    summary = Column(Text, nullable=True)
    hidden_summary = Column(Text, nullable=True)
    abv = Column(DECIMAL(4, 2), nullable=True)
    category = Column(String(64), nullable=True)
    sweetness = Column(Integer, nullable=True)
    sourness = Column(Integer, nullable=True)
    bitterness = Column(Integer, nullable=True)
    price = Column(DECIMAL(10, 2), nullable=False)
    price = Column(DECIMAL(10, 2), nullable=False)
    image_key = Column(String(512), nullable=True)
    is_in_stock = Column(Boolean, default=True, nullable=False)
    created_at = Column(
        DateTime, nullable=False, default=datetime.utcnow
    )
    updated_at = Column(
        DateTime, nullable=False, default=datetime.utcnow, onupdate=datetime.utcnow
    )


class Food(Base):
    __tablename__ = "foods"

    id = Column(BigInteger, primary_key=True, autoincrement=True)
    cn_name = Column(String(120), nullable=False)
    en_name = Column(String(120), nullable=True)
    summary = Column(Text, nullable=True)
    hidden_summary = Column(Text, nullable=True)
    category = Column(String(64), nullable=True)
    sweetness = Column(Integer, nullable=True)
    sourness = Column(Integer, nullable=True)
    bitterness = Column(Integer, nullable=True)
    price = Column(DECIMAL(10, 2), nullable=False)
    price = Column(DECIMAL(10, 2), nullable=False)
    image_key = Column(String(512), nullable=True)
    is_in_stock = Column(Boolean, default=True, nullable=False)
    created_at = Column(
        DateTime, nullable=False, default=datetime.utcnow
    )
    updated_at = Column(
        DateTime, nullable=False, default=datetime.utcnow, onupdate=datetime.utcnow
    )


class DrinkSalesTag(Base):
    __tablename__ = "drink_sales_tags"

    drink_id = Column(BigInteger, primary_key=True)
    sales_tag_id = Column(BigInteger, primary_key=True)


class FoodSalesTag(Base):
    __tablename__ = "food_sales_tags"

    food_id = Column(BigInteger, primary_key=True)
    sales_tag_id = Column(BigInteger, primary_key=True)


class DrinkProductTag(Base):
    __tablename__ = "drink_product_tags"

    drink_id = Column(BigInteger, primary_key=True)
    product_tag_id = Column(BigInteger, primary_key=True)


class FoodProductTag(Base):
    __tablename__ = "food_product_tags"

    food_id = Column(BigInteger, primary_key=True)
    product_tag_id = Column(BigInteger, primary_key=True)
