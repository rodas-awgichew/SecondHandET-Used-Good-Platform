"""
Seeds the fixed category list. Safe to re-run — skips any slug that already exists.

Run with:  python -m scripts.seed_categories
Or in Docker: docker compose exec api python -m scripts.seed_categories
"""

import asyncio

from sqlalchemy import select

from app.core.database import AsyncSessionLocal
from app.models.category import Category

CATEGORIES = [
    ("Electronics", "electronics"),
    ("Furniture", "furniture"),
    ("Clothing", "clothing"),
    ("Vehicles", "vehicles"),
    ("Home & Garden", "home-garden"),
    ("Books", "books"),
    ("Baby & Kids", "baby-kids"),
    ("Other", "other"),
]


async def seed():
    async with AsyncSessionLocal() as db:
        for name, slug in CATEGORIES:
            existing = await db.execute(select(Category).where(Category.slug == slug))
            if existing.scalar_one_or_none():
                print(f"skip (exists): {slug}")
                continue
            db.add(Category(name=name, slug=slug))
            print(f"added: {slug}")
        await db.commit()


if __name__ == "__main__":
    asyncio.run(seed())