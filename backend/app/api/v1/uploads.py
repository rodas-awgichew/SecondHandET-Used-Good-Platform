from fastapi import APIRouter, Depends

from app.api.v1.deps import get_current_user
from app.models.user import User
from app.services.cloudinary_service import generate_upload_signature

router = APIRouter()


@router.get("/signature")
async def get_upload_signature(current_user: User = Depends(get_current_user)):
    """
    Client flow: call this first, then upload the file directly to
    Cloudinary's API using the returned params (never through our
    backend). Requires auth so an anonymous script can't mint upload
    signatures and dump files into our Cloudinary account for free.
    """
    return generate_upload_signature()