import re

def update_main_py():
    with open("main.py", "r", encoding="utf-8") as f:
        content = f.read()

    start_match = re.search(r'@app\.post\("/analyze-report"\)', content)
    end_match = re.search(r'# DELETE /api/v1/public-reports/\{report_id\}', content)

    if not start_match or not end_match:
        print("Could not find boundaries")
        return

    start_idx = start_match.start()
    end_idx = end_match.start()

    new_func = """@app.post("/analyze-report")
@limiter.limit("3/minute")
async def analyze_report(
    request: Request,
    image_urls: list[str] = Form(...),
    reporter_name: str = Form(""),
    reporter_phone: str = Form(""),
    location_text: str = Form(""),
    latitude: float = Form(None),
    longitude: float = Form(None),
    notes: str = Form(""),
    nearest_station_id: str = Form(None),
    target_person_id: str = Form(None)
):
    import httpx
    import datetime
    import numpy as np
    import json
    import asyncio
    
    analysis_results = []
    best_confidence = -1.0
    best_person_id = None
    best_image_url = None
    
    unique_matched_persons = set()

    try:
        async with httpx.AsyncClient() as client:
            for i_url in image_urls:
                img_res = {
                    "image_url": i_url,
                    "face_detected": False,
                    "confidence": 0.0,
                    "person_id": None
                }
                try:
                    resp = await client.get(i_url, timeout=30)
                    resp.raise_for_status()
                    image_bytes = resp.content
                    
                    try:
                        embedding = FacePipeline.get_instance().get_embedding_from_bytes(image_bytes).tolist()
                        img_res["face_detected"] = True
                        
                        conf = 0.0
                        pid = None
                        
                        if target_person_id:
                            target_emb_resp = supabase.table("person_embeddings").select("embedding_vector").eq("person_id", target_person_id).execute()
                            if target_emb_resp.data:
                                emb_list = [np.array(r["embedding_vector"]) for r in target_emb_resp.data]
                                query_emb = np.array(embedding)
                                query_norm = query_emb / np.linalg.norm(query_emb)
                                max_sim = 0.0
                                for db_emb in emb_list:
                                    db_norm = db_emb / np.linalg.norm(db_emb)
                                    sim = np.dot(query_norm, db_norm)
                                    if sim > max_sim:
                                        max_sim = sim
                                
                                conf = float(max_sim * 100)
                                conf = min(100.0, max(0.0, conf))
                                pid = target_person_id
                        else:
                            faiss_result = FaceSearchEngine.get_instance().search(embedding)
                            conf = faiss_result.get("conf", 0.0)
                            pid = faiss_result.get("person_id")
                        
                        img_res["confidence"] = conf
                        img_res["person_id"] = pid
                        
                        if conf > best_confidence:
                            best_confidence = conf
                            best_person_id = pid
                            best_image_url = i_url
                            
                        if conf >= 75.0 and pid:
                            unique_matched_persons.add(pid)
                            
                    except Exception as ai_exc:
                        pipeline_logger.error(f"AI Pipeline failed for image {i_url}: {ai_exc}")
                except Exception as dl_exc:
                    pipeline_logger.error(f"Download failed for image {i_url}: {dl_exc}")
                    
                analysis_results.append(img_res)

        def cleanup_images():
            bucket_marker = '/storage/v1/object/public/report-images/'
            paths_to_remove = []
            for i_url in image_urls:
                if bucket_marker in i_url:
                    parts = i_url.split(bucket_marker)
                    if len(parts) == 2:
                        paths_to_remove.append(parts[1].split("?")[0])
            if paths_to_remove:
                try:
                    supabase.storage.from_("report-images").remove(paths_to_remove)
                    backend_logger.info(f"Removed bad report images: {paths_to_remove}")
                except Exception as e:
                    backend_logger.error(f"Failed to delete bad report images: {e}")

        # Conflict Detection
        if len(unique_matched_persons) > 1:
            cleanup_images()
            return {
                "success": True,
                "accepted": False,
                "reason": "Conflicting high-confidence matches detected across images."
            }

        # Apply Thresholds
        if best_confidence < 0:
            cleanup_images()
            return {
                "success": True,
                "accepted": False,
                "reason": "No clear face detected in any image."
            }
            
        is_high_confidence = (best_confidence >= 75.0)
        is_review_needed = bool(target_person_id and (25.0 <= best_confidence < 75.0))

        if (not is_high_confidence and not target_person_id) or (best_confidence < 25.0 and target_person_id):
            cleanup_images()
            return {
                "success": True,
                "accepted": False,
                "reason": "No relevant match found."
            }

        ai_confidence = int(best_confidence)
        
        person_name = "Unknown"
        owner_station = nearest_station_id
        if best_person_id:
            person_resp = supabase.table("missing_persons").select("full_name, police_station_id").eq("id", best_person_id).maybe_single().execute()
            if person_resp.data:
                person_name = person_resp.data["full_name"]
                if person_resp.data.get("police_station_id"):
                    owner_station = person_resp.data["police_station_id"]

        report_id = None
        match_status = "matched" if is_high_confidence else "review_needed"
        
        if is_high_confidence:
            report_data = {
                "reporter_name": reporter_name,
                "reporter_phone": reporter_phone,
                "report_location": location_text,
                "gps_lat": latitude,
                "gps_lng": longitude,
                "notes": notes,
                "uploaded_images": image_urls,
                "best_image_url": best_image_url,
                "analysis_results": analysis_results,
                "match_status": "matched",
                "ai_confidence": ai_confidence,
                "detected_person_id": best_person_id,
                "nearest_station_id": owner_station,
                "status": "matched",
                "report_time": datetime.datetime.now(datetime.timezone.utc).isoformat()
            }
            report_resp = supabase.table("public_reports").insert(report_data).select().execute()
            report_id = report_resp.data[0]["id"] if report_resp.data else None
        else:
            review_data = {
                "reporter_name": reporter_name,
                "reporter_phone": reporter_phone,
                "location": location_text,
                "latitude": latitude,
                "longitude": longitude,
                "notes": notes,
                "image_url": image_urls[0],
                "best_image_url": best_image_url,
                "analysis_results": analysis_results,
                "confidence": ai_confidence,
                "target_person_id": best_person_id,
                "station_id": owner_station,
                "status": "pending"
            }
            review_resp = supabase.table("review_needed_reports").insert(review_data).select().execute()
            report_id = review_resp.data[0]["id"] if review_resp.data else None

        if is_high_confidence and best_person_id:
            alert_data = {
                "person_id": best_person_id,
                "person_name": person_name,
                "confidence": ai_confidence,
                "camera_id": None,
                "station_id": owner_station,
                "location": location_text,
                "image_url": best_image_url,
                "status": "active",
                "latitude": latitude,
                "longitude": longitude,
            }
            alert_resp = supabase.table("alerts").insert(alert_data).select().execute()
            alert_id = alert_resp.data[0]["id"] if alert_resp.data else None
            
            if alert_resp.data:
                asyncio.create_task(realtime_db_manager.broadcast_event("alerts", "INSERT", alert_resp.data[0]))

            supabase.table("notifications").insert({
                "title": "🎯 AI Match Found from Public Sighting",
                "message": f"SafeVision AI matched a public sighting to {person_name} with {ai_confidence}% confidence at {location_text}.",
                "type": "alert",
                "target_role": "police",
                "station_id": owner_station,
                "is_read": False,
            }).execute()

            supabase.table("activity_logs").insert({
                "action": "SYSTEM_ALERT",
                "target_type": "alert",
                "target_id": str(alert_id),
                "details": f"AI matched public sighting to {person_name}",
            }).execute()
            
            supabase.table("activity_logs").insert({
                "action": "PUBLIC_REPORT_SUBMITTED",
                "target_type": "public_report",
                "target_id": str(report_id),
                "details": f"New public sighting report submitted at {location_text}",
            }).execute()
            
            supabase.table("notifications").insert({
                "title": "New Public Sighting Report",
                "message": f"A citizen submitted a sighting report near {location_text}.",
                "type": "alert",
                "target_role": "police",
                "station_id": owner_station,
                "is_read": False,
            }).execute()

        elif is_review_needed:
            try:
                supabase.table("activity_logs").insert({
                    "action": "REVIEW_NEEDED_SUBMITTED",
                    "target_type": "review_needed",
                    "target_id": str(report_id),
                    "details": f"New low-confidence sighting requires review for {person_name} at {location_text}",
                }).execute()
            except Exception as e:
                pass
            
            try:
                supabase.table("notifications").insert({
                    "title": "Sighting Review Needed",
                    "message": f"A new sighting report for {person_name} requires police verification.",
                    "type": "alert",
                    "target_role": "police",
                    "station_id": owner_station,
                    "is_read": False,
                }).execute()
            except Exception as e:
                pass

        return {
            "success": True,
            "accepted": True,
            "report_id": report_id,
            "match_status": match_status,
            "ai_confidence": ai_confidence,
            "detected_person_id": best_person_id
        }

    except Exception as e:
        pipeline_logger.error(f"Unexpected error in analyze_report: {e}")
        return {"success": False, "accepted": False, "reason": str(e)}
"""
    new_content = content[:start_idx] + new_func + content[end_idx:]
    with open("main.py", "w", encoding="utf-8") as f:
        f.write(new_content)
    print("Updated main.py successfully")

update_main_py()
