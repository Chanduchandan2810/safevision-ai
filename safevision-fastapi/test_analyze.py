import httpx
import asyncio

async def test():
    async with httpx.AsyncClient() as client:
        resp = await client.post(
            "http://127.0.0.1:8000/analyze-report",
            data={
                "image_urls": ["https://jizyvirhxxvbpxbbdbzq.supabase.co/storage/v1/object/public/report-images/test.jpg"],
                "reporter_name": "Test",
                "reporter_phone": "123",
                "location_text": "Test Loc",
                "target_person_id": "5370391b-87a5-4c06-a8ea-a40bb05b7c8d"
            }
        )
        print(resp.status_code)
        print(resp.text)

asyncio.run(test())
