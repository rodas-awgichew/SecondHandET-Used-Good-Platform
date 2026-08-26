"""
Grants admin privileges to an existing account by phone number. This is
deliberately a script, not an API endpoint — there is no HTTP path in this
codebase that can set is_admin=True on any account, including the caller's
own. Run this directly against the database when you and your team decide
someone should have admin access.

Usage:
    python -m app.scripts.make_admin +251911111111
Or in Docker:
    docker compose exec api python -m app.scripts.make_admin +251911111111
"""

import asyncio
import sys

if sys.platform == "win32":
    asyncio.set_event_loop_policy(asyncio.WindowsSelectorEventLoopPolicy())

from sqlalchemy import select

from app.core.database import AsyncSessionLocal
from app.models.user import User


async def make_admin(phone: str):
    async with AsyncSessionLocal() as db:
        result = await db.execute(select(User).where(User.phone == phone))
        user = result.scalar_one_or_none()

        if user is None:
            print(f"No user found with phone {phone}")
            return

        if user.is_admin:
            print(f"{user.name} ({phone}) is already an admin")
            return

        user.is_admin = True
        await db.commit()
        print(f"{user.name} ({phone}) is now an admin")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        print("Usage: python -m app.scripts.make_admin <phone>")
        sys.exit(1)

    asyncio.run(make_admin(sys.argv[1]))
