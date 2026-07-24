import asyncio
import os
import httpx
from dotenv import load_dotenv

load_dotenv()
API_URL = "http://127.0.0.1:8000"

async def test_api():
    # Login as admin to get token
    login_data = {
        "email": "admin@safevision.com",
        "password": "password123"
    }
    
    async with httpx.AsyncClient() as client:
        # Assuming we can just hit it without token for a quick schema test? 
        # Wait, if we hit it without token, we get 401. So the user said "After retry / refresh it reaches the endpoint but now returns 422".
        # This implies they have a valid token now (from the previous fix).
        
        # Let's bypass the token by just validating the Pydantic model directly
        from models import ResolvePersonRequest
        from pydantic import ValidationError
        
        payload = {
            "found_method": "MANUAL",
            "found_location": "nm",
            "resolved_by_user_id": None
        }
        
        try:
            ResolvePersonRequest(**payload)
        except ValidationError as e:
            print(e.json())

if __name__ == "__main__":
    asyncio.run(test_api())
