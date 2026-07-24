def fix_activity_logs():
    with open("main.py", "r", encoding="utf-8") as f:
        content = f.read()
    
    # Replace the create_activity_log method to handle 'system' user_id
    new_method = """@app.post("/api/v1/activity_logs")
async def create_activity_log(request: Request):
    try:
        data = await request.json()
        if data.get("user_id") == "system":
            data["user_id"] = None
            
        resp = supabase.table("activity_logs").insert(data).select().execute()
        return {"status": "success", "data": resp.data[0] if resp.data else None}
    except Exception as e:
        print(f"Error creating activity log: {e}")
        raise HTTPException(status_code=500, detail=str(e))"""

    import re
    # Find the old method
    pattern = r'@app\.post\("/api/v1/activity_logs"\).*?raise HTTPException\(status_code=500, detail=str\(e\)\)'
    new_content = re.sub(pattern, new_method, content, flags=re.DOTALL)
    
    with open("main.py", "w", encoding="utf-8") as f:
        f.write(new_content)
    print("Fixed activity_logs endpoint!")

fix_activity_logs()
