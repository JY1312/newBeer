import sys
import os
from sqlalchemy import text, inspect

# Add current directory to path
sys.path.append(os.getcwd())

from backend.db import engine

def migrate():
    inspector = inspect(engine)
    with engine.begin() as conn:
        # 1. Migrate Drinks
        if inspector.has_table("drinks"):
            columns = [c['name'] for c in inspector.get_columns("drinks")]
            if "is_in_stock" not in columns:
                print("Adding 'is_in_stock' to 'drinks' table...")
                conn.execute(text("ALTER TABLE drinks ADD COLUMN is_in_stock BOOLEAN NOT NULL DEFAULT TRUE"))
                print("✅ Added 'is_in_stock' to 'drinks'.")
            else:
                print("ℹ️ 'drinks' table already has 'is_in_stock'.")
        
        # 2. Migrate Foods
        if inspector.has_table("foods"):
            columns = [c['name'] for c in inspector.get_columns("foods")]
            if "is_in_stock" not in columns:
                print("Adding 'is_in_stock' to 'foods' table...")
                conn.execute(text("ALTER TABLE foods ADD COLUMN is_in_stock BOOLEAN NOT NULL DEFAULT TRUE"))
                print("✅ Added 'is_in_stock' to 'foods'.")
            else:
                print("ℹ️ 'foods' table already has 'is_in_stock'.")

if __name__ == "__main__":
    try:
        migrate()
        print("Migration completed successfully.")
    except Exception as e:
        print(f"Migration failed: {e}")
