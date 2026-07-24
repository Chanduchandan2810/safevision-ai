import re

MAIN_FILE = r"C:\missing person antigravity\safevision-fastapi\main.py"

with open(MAIN_FILE, "r", encoding="utf-8") as f:
    content = f.read()

# Replace detail=str(exc) and detail=str(e)
content = content.replace('detail=str(exc)', 'detail="An internal error occurred."')
content = content.replace('detail=str(e)', 'detail="An internal error occurred."')

# Inject handlers before Rate Limiting
handlers_code = """
import uuid
from fastapi.responses import JSONResponse
from fastapi.exceptions import RequestValidationError

@app.middleware("http")
async def add_request_id_middleware(request: Request, call_next):
    request_id = str(uuid.uuid4())
    request.state.request_id = request_id
    response = await call_next(request)
    response.headers["X-Request-ID"] = request_id
    return response

@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    req_id = getattr(request.state, "request_id", "unknown")
    ip = request.client.host if request.client else "unknown"
    backend_logger.critical(
        f"Request ID: {req_id} | Path: {request.url.path} | Method: {request.method} | IP: {ip} | Exception: {type(exc).__name__}",
        exc_info=True
    )
    msg = "Something went wrong. Please try again later."
    return JSONResponse(
        status_code=500,
        content={"success": False, "message": msg, "detail": msg}
    )

@app.exception_handler(HTTPException)
async def http_exception_handler(request: Request, exc: HTTPException):
    req_id = getattr(request.state, "request_id", "unknown")
    
    if exc.status_code >= 500:
        backend_logger.error(f"Request ID: {req_id} | {exc.status_code} | {exc.detail}")
    elif exc.status_code in (400, 401, 403, 409, 413, 415, 422, 429):
        backend_logger.warning(f"Request ID: {req_id} | {exc.status_code} | {exc.detail}")
    else:
        backend_logger.info(f"Request ID: {req_id} | {exc.status_code} | {exc.detail}")
        
    return JSONResponse(
        status_code=exc.status_code,
        content={"success": False, "message": exc.detail, "detail": exc.detail}
    )

@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request: Request, exc: RequestValidationError):
    req_id = getattr(request.state, "request_id", "unknown")
    backend_logger.warning(f"Request ID: {req_id} | Validation Error: {exc.errors()}")
    msg = "Invalid request data."
    return JSONResponse(
        status_code=422,
        content={"success": False, "message": msg, "detail": msg}
    )

"""

if "def global_exception_handler" not in content:
    content = content.replace("# Rate Limiting", handlers_code + "\n# Rate Limiting")

with open(MAIN_FILE, "w", encoding="utf-8") as f:
    f.write(content)

print("Updated main.py")
