import time

import cloudinary
import cloudinary.uploader
import cloudinary.utils

from app.core.config import settings

cloudinary.config(
    cloud_name=settings.CLOUDINARY_CLOUD_NAME,
    api_key=settings.CLOUDINARY_API_KEY,
    api_secret=settings.CLOUDINARY_API_SECRET,
    secure=True,
)


def generate_upload_signature(folder: str = "secondhand-et/listings") -> dict:
    """
    Signed uploads over an unsigned preset: the client still uploads
    directly to Cloudinary (we never touch image bytes), but every upload
    is scoped to our folder and expires after a few minutes — an unsigned
    preset has no such constraints once its name is known. The API secret
    never leaves this function; only the resulting signature is sent to
    the client.
    """
    timestamp = int(time.time())
    params_to_sign = {"timestamp": timestamp, "folder": folder}

    signature = cloudinary.utils.api_sign_request(params_to_sign, settings.CLOUDINARY_API_SECRET)

    return {
        "timestamp": timestamp,
        "signature": signature,
        "api_key": settings.CLOUDINARY_API_KEY,
        "cloud_name": settings.CLOUDINARY_CLOUD_NAME,
        "folder": folder,
    }


def delete_asset(public_id: str) -> bool:
    """Called when an image is removed from a listing, so storage doesn't
    silently accumulate orphaned files Cloudinary still bills/counts.

    Deliberately swallows failures rather than raising: if Cloudinary is
    unreachable or misconfigured, the seller should still be able to
    remove the image from their own listing. Worst case is a temporarily
    orphaned Cloudinary asset — a minor storage cost, and far better than
    blocking a user from editing their own listing because of a third-party
    outage on our end.
    """
    try:
        result = cloudinary.uploader.destroy(public_id)
        return result.get("result") == "ok"
    except Exception:
        return False