import sys
import os

# Add current directory to path so we can import backend modules
sys.path.append(os.getcwd())

from sqlalchemy import inspect
from backend.db import engine

def check_columns():
    inspector = inspect(engine)
    
    print("--- Checking 'drinks' table ---")
    if inspector.has_table("drinks"):
        columns = [c['name'] for c in inspector.get_columns("drinks")]
        print(f"Columns: {columns}")
        if "is_in_stock" in columns:
            print("✅ 'is_in_stock' column exists.")
        else:
            print("❌ 'is_in_stock' column MISSING.")
    else:
        print("❌ 'drinks' table not found.")

    print("\n--- Checking 'foods' table ---")
    if inspector.has_table("foods"):
        columns = [c['name'] for c in inspector.get_columns("foods")]
        print(f"Columns: {columns}")
        if "is_in_stock" in columns:
            print("✅ 'is_in_stock' column exists.")
        else:
            print("❌ 'is_in_stock' column MISSING.")
    else:
        print("❌ 'foods' table not found.")

if __name__ == "__main__":
    check_columns()
