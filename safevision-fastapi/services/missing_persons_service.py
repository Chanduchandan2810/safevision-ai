from fastapi import HTTPException
import uuid

# Shared business logic for missing persons
# Extracted to avoid duplicating logic across REST and legacy endpoints.

async def svc_start_embedding_for_person(
    person_id: str,
    supabase,
    background_tasks,
    generate_embeddings_func
) -> dict:
    resp = supabase.table("missing_persons").select("id, full_name, images").eq("id", person_id).maybe_single().execute()
    person = resp.data
    if not person:
        raise HTTPException(status_code=404, detail="Person not found")
        
    images = person.get("images") or []
    full_name = person.get("full_name", "")

    # Increment embedding attempts
    try:
        supabase.rpc('increment_embedding_attempts', {'p_id': person_id}).execute()
    except Exception as e:
        print(f"Error incrementing attempts: {e}")

    background_tasks.add_task(generate_embeddings_func, person_id, full_name, images)
    return {"status": "success", "message": "Embedding generation started in background"}

async def svc_create_missing_person(
    payload: dict,
    supabase,
    background_tasks,
    generate_embeddings_func
) -> dict:
    # 1. Insert into missing_persons
    # ensure ID is provided or generate one
    if "id" not in payload:
        payload["id"] = str(uuid.uuid4())
        
    resp = supabase.table("missing_persons").insert(payload).select("id, full_name, images").execute()
    if not resp.data:
        raise HTTPException(status_code=500, detail="Failed to insert missing person")
        
    person = resp.data[0]
    person_id = person["id"]

    # 2. Start background embedding generation
    await svc_start_embedding_for_person(person_id, supabase, background_tasks, generate_embeddings_func)
    
    return person

async def svc_update_missing_person(
    person_id: str,
    update_data: dict,
    new_images: list[str] | None,
    supabase,
    faiss_manager,
    sync_url: str,
    background_tasks,
    generate_embeddings_func
) -> dict:
    # 1. Fetch existing person
    resp = supabase.table("missing_persons").select("*").eq("id", person_id).maybe_single().execute()
    person = resp.data
    if not person:
        raise HTTPException(status_code=404, detail="Person not found")

    old_images = person.get("images") or []
    final_images = new_images if new_images is not None else old_images
    
    removed_images = set(old_images) - set(final_images)
    added_images = set(final_images) - set(old_images)
    
    existing_results = person.get("image_embedding_results") or {}

    # 2. Handle Removed Images
    if removed_images:
        bucket_marker = '/storage/v1/object/public/missing-person-images/'
        paths_to_remove = []
        for img in removed_images:
            parts = img.split(bucket_marker)
            if len(parts) == 2:
                paths_to_remove.append(parts[1])
                
            # Fetch embedding ID to notify pipeline
            try:
                emb_resp = supabase.table("person_embeddings").select("id").eq("person_id", person_id).eq("source_image_url", img).execute()
                if emb_resp.data:
                    emb_id = emb_resp.data[0]["id"]
                    supabase.table("person_embeddings").delete().eq("id", emb_id).execute()
                    
                    try:
                        faiss_manager.remove_embedding(emb_id, save_to_disk=True)
                    except Exception as e:
                        print(f"[FAISS] Failed to update local index: {e}")
                    
                    try:
                        import requests
                        requests.post(f"{sync_url}/remove_embedding", json={"embedding_id": emb_id}, timeout=2)
                    except Exception as e:
                        print(f"[SYNC] Pipeline unavailable: {e}")
            except Exception as exc:
                print(f"Error deleting embedding for removed image {img}: {exc}")
                
            existing_results.pop(img, None)
            
        if paths_to_remove:
            try:
                supabase.storage.from_("missing-person-images").remove(paths_to_remove)
            except Exception as e:
                print(f"Error removing images from storage: {e}")

    # 3. Update DB
    update_payload = update_data if update_data else {}
    update_payload["images"] = final_images
    update_payload["image_embedding_results"] = existing_results
    
    if added_images:
        update_payload["embedding_attempts"] = 1
        update_payload["embedding_status"] = "pending"
        update_payload["embedding_error"] = None

    try:
        updated = supabase.table("missing_persons").update(update_payload).eq("id", person_id).select("*").execute()
        updated_person = updated.data[0] if updated.data else None
    except Exception as exc:
        print(f"Error updating missing_persons: {exc}")
        raise HTTPException(status_code=500, detail=str(exc))

    # 4. Generate embeddings for purely new images in the background
    if added_images:
        full_name = update_payload.get("full_name", person.get("full_name", ""))
        background_tasks.add_task(generate_embeddings_func, person_id, full_name, final_images, list(added_images))
        
    return updated_person

async def svc_delete_missing_person(
    person_id: str,
    user_role: str,
    user_station: str,
    supabase,
    faiss_manager,
    sync_url: str
):
    # 1. Fetch person
    resp = supabase.table("missing_persons").select("images, police_station_id").eq("id", person_id).maybe_single().execute()
    person = resp.data
    if not person:
        raise HTTPException(status_code=404, detail="Person not found")

    if user_role != "admin":
        if person.get("police_station_id") != user_station:
            raise HTTPException(status_code=403, detail="Not authorized to delete this record")

    if person.get("images"):
        bucket_marker = '/storage/v1/object/public/missing-person-images/'
        paths_to_remove = []
        for img in person["images"]:
            parts = img.split(bucket_marker)
            if len(parts) == 2:
                paths_to_remove.append(parts[1])
        if paths_to_remove:
            try:
                supabase.storage.from_("missing-person-images").remove(paths_to_remove)
            except Exception as e:
                print(f"Error removing images from storage for person {person_id}: {e}")

    # 2. Update local FAISS
    try:
        faiss_manager.remove_person(person_id, save_to_disk=True)
    except Exception as e:
        print(f"[FAISS] Failed to update local index: {e}")

    # 3. Notify AI Pipeline
    try:
        import requests
        requests.post(f"{sync_url}/remove_person", json={"person_id": person_id}, timeout=2)
    except Exception as e:
        print(f"[SYNC] Pipeline unavailable ({e}). Will be synchronized during startup recovery.")

    # 4. Robust cascade delete of related data
    try:
        # A. Collect reports
        pub_resp = supabase.table("public_reports").select("id, uploaded_images").or_(f"detected_person_id.eq.{person_id},linked_person_id.eq.{person_id}").execute()
        rev_resp = supabase.table("review_needed_reports").select("id, image_url").or_(f"target_person_id.eq.{person_id},linked_person_id.eq.{person_id}").execute()
        
        # B. Delete Report Images from storage
        report_images = []
        bucket_marker = '/storage/v1/object/public/report-images/'
        
        for r in pub_resp.data or []:
            imgs = r.get("uploaded_images")
            if imgs:
                for img in imgs:
                    if type(img) == str and bucket_marker in img:
                        parts = img.split(bucket_marker)
                        if len(parts) == 2:
                            report_images.append(parts[1].split("?")[0])
                            
        for r in rev_resp.data or []:
            img = r.get("image_url")
            if img and type(img) == str and bucket_marker in img:
                parts = img.split(bucket_marker)
                if len(parts) == 2:
                    report_images.append(parts[1].split("?")[0])
                    
        if report_images:
            try:
                supabase.storage.from_("report-images").remove(report_images)
                print(f"Removed {len(report_images)} report images for person {person_id}")
            except Exception as e:
                print(f"Failed to delete report images from storage: {e}")

        # C. Delete database records sequentially
        supabase.table("public_reports").delete().or_(f"detected_person_id.eq.{person_id},linked_person_id.eq.{person_id}").execute()
        supabase.table("review_needed_reports").delete().or_(f"target_person_id.eq.{person_id},linked_person_id.eq.{person_id}").execute()
        supabase.table("person_embeddings").delete().eq("person_id", person_id).execute()
        supabase.table("alerts").delete().eq("person_id", person_id).execute()
        supabase.table("detection_records").delete().eq("person_id", person_id).execute()
        supabase.table("activity_logs").delete().eq("target_id", person_id).execute()
    except Exception as exc:
        print(f"Error during robust cascade delete for {person_id}: {exc}")
        raise HTTPException(status_code=500, detail=f"Failed to delete related data: {exc}")

    # 5. Delete missing_persons record
    try:
        supabase.table("missing_persons").delete().eq("id", person_id).execute()
    except Exception as exc:
        print(f"Error deleting missing person {person_id}: {exc}")
        raise HTTPException(status_code=500, detail=str(exc))
        
    return {"status": "success"}
