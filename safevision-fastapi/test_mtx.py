import httpx
import asyncio
import json

async def check():
    async with httpx.AsyncClient() as c:
        try:
            r1 = await c.get("http://127.0.0.1:9997/v3/paths/list")
            print("--- /v3/paths/list ---")
            print(json.dumps(r1.json(), indent=2))
        except Exception as e:
            print("Error paths list", e)
            
        try:
            r2 = await c.get("http://127.0.0.1:9997/v3/config/paths/list")
            print("\n--- /v3/config/paths/list ---")
            print(json.dumps(r2.json(), indent=2))
        except Exception as e:
            print("Error config list", e)

if __name__ == "__main__":
    asyncio.run(check())
