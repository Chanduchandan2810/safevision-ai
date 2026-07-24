from slowapi import Limiter, _rate_limit_exceeded_handler
from slowapi.util import get_remote_address
from fastapi import Request

# Global Rate Limiter
limiter = Limiter(key_func=get_remote_address, default_limits=["60/minute"])

def user_key_func(request: Request):
    return request.headers.get("Authorization") or get_remote_address(request)

def pipeline_key_func(request: Request):
    return request.headers.get("X-API-Key") or get_remote_address(request)
