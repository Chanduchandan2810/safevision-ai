from fastapi import APIRouter, UploadFile, File, Form, Depends, HTTPException, Request
from auth import require_role, verify_api_key
from limiter import limiter, user_key_func
from supabase_client import supabase
import filetype
import uuid
import os

router = APIRouter()

ALLOWED_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"]
MAX_FILE_SIZE = 10 * 1024 * 1024  # 10 MB

async def validate_image(file: UploadFile) -> bytes:
    content = await file.read()
    
    if len(content) > MAX_FILE_SIZE:
        raise HTTPException(status_code=413, detail="File too large (max 10MB).")
        
    kind = filetype.guess(content)
    if kind is None or kind.mime not in ALLOWED_MIME_TYPES:
        raise HTTPException(status_code=415, detail="Unsupported file type. Only JPEG, PNG, and WebP are allowed.")
        
    return content

def upload_to_supabase(bucket: str, file_bytes: bytes, original_filename: str) -> str:
    ext = os.path.splitext(original_filename)[1]
    if not ext:
        ext = ".jpg"
    
    unique_filename = f"{uuid.uuid4()}{ext}"
    
    try:
        # Note: the python supabase client uses `supabase.storage.from_()`.
        res = supabase.storage.from_(bucket).upload(
            file=file_bytes,
            path=unique_filename,
            file_options={"content-type": filetype.guess(file_bytes).mime}
        )
        
        # Get public URL
        public_url = supabase.storage.from_(bucket).get_public_url(unique_filename)
        return public_url
    except Exception as e:
        print(f"Error uploading to Supabase: {e}")
        raise HTTPException(status_code=500, detail="Failed to upload file to storage.")

@router.post("/api/v1/upload/secure")
async def upload_secure(
    bucket_name: str = Form(...),
    file: UploadFile = File(...),
    user: dict = Depends(require_role("police", "admin"))
):
    """Secure upload for authenticated users (police, admin)."""
    # Prevent arbitrary bucket access
    ALLOWED_SECURE_BUCKETS = ["missing-person-images", "alert-images"]
    if bucket_name not in ALLOWED_SECURE_BUCKETS:
        raise HTTPException(status_code=400, detail="Invalid bucket name.")
        
    content = await validate_image(file)
    public_url = upload_to_supabase(bucket_name, content, file.filename)
    
    return {"url": public_url, "path": public_url.split("/")[-1], "success": True}

@router.post("/api/v1/upload/public")
async def upload_public(
    bucket_name: str = Form(...),
    file: UploadFile = File(...)
):
    """Public upload for anonymous users (e.g., public reports). Hardcoded buckets."""
    ALLOWED_PUBLIC_BUCKETS = ["report-images", "public-report-uploads"]
    if bucket_name not in ALLOWED_PUBLIC_BUCKETS:
        raise HTTPException(status_code=400, detail="Invalid bucket name.")

    content = await validate_image(file)
    public_url = upload_to_supabase(bucket_name, content, file.filename)
    
    return {"url": public_url, "path": public_url.split("/")[-1], "success": True}

@router.post("/api/v1/upload/pipeline")
async def upload_pipeline(
    bucket_name: str = Form(...),
    file: UploadFile = File(...),
    # Depends on PIPELINE_API_KEY
    _ = Depends(verify_api_key)
):
    """Pipeline upload for AI components. Requires PIPELINE_API_KEY."""
    ALLOWED_PIPELINE_BUCKETS = ["camera-snapshots", "alert-images"]
    if bucket_name not in ALLOWED_PIPELINE_BUCKETS:
        raise HTTPException(status_code=400, detail="Invalid bucket name.")
        
    content = await validate_image(file)
    public_url = upload_to_supabase(bucket_name, content, file.filename)
    
    return {"url": public_url, "path": public_url.split("/")[-1], "success": True}

@router.delete("/api/v1/upload/secure")
@limiter.limit("10/minute", key_func=user_key_func)
async def delete_secure(
    request: Request,
    bucket_name: str,
    path: str,
    user: dict = Depends(require_role("police", "admin"))
):
    """Secure delete for authenticated users (police, admin)."""
    ALLOWED_SECURE_BUCKETS = ["missing-person-images", "alert-images", "report-images", "camera-snapshots"]
    if bucket_name not in ALLOWED_SECURE_BUCKETS:
        raise HTTPException(status_code=400, detail="Invalid bucket name.")
        
    try:
        supabase.storage.from_(bucket_name).remove([path])
        return {"success": True}
    except Exception as e:
        print(f"Error deleting from Supabase: {e}")
        raise HTTPException(status_code=500, detail="Failed to delete file from storage.")
