import asyncio
import numpy as np
from unittest.mock import patch, MagicMock

# Import the actual logic to test it
import main

async def test_routing_logic():
    print("Testing analyze_report routing logic...\n")
    
    async def mock_analyze_report(confidences, target_person_id=None):
        best_confidence = -1.0
        best_person_id = None
        best_image_url = None
        unique_matched_persons = set()
        analysis_results = []
        
        for i, conf in enumerate(confidences):
            img_res = {
                "image_url": f"url_{i}",
                "face_detected": True,
                "confidence": conf,
                "person_id": "person_1" if conf > 0 else None
            }
            analysis_results.append(img_res)
            
            pid = "person_1" if conf > 0 else None
            if conf > best_confidence:
                best_confidence = conf
                best_person_id = pid
                best_image_url = f"url_{i}"
                
            if conf >= 75.0 and pid:
                unique_matched_persons.add(pid)
                
        # Conflict Detection
        if len(unique_matched_persons) > 1:
            return {"success": True, "accepted": False, "reason": "Conflicting high-confidence matches detected across images."}

        # Apply Thresholds
        if best_confidence < 0:
            return {"success": True, "accepted": False, "reason": "No clear face detected in any image."}
            
        is_high_confidence = (best_confidence >= 75.0)
        is_review_needed = bool(target_person_id and (25.0 <= best_confidence < 75.0))

        if (not is_high_confidence and not target_person_id) or (best_confidence < 25.0 and target_person_id):
            return {"success": True, "accepted": False, "reason": "No relevant match found."}

        ai_confidence = int(best_confidence)
        person_name = "Unknown"
        owner_station = None
        
        match_status = "matched" if is_high_confidence else "review_needed"
        
        # Determine table
        if is_high_confidence:
            table = "public_reports"
        else:
            table = "review_needed_reports"
            
        return {
            "success": True, 
            "accepted": True,
            "best_confidence": best_confidence,
            "match_status": match_status,
            "target_table": table,
            "resource": "public_report" if is_high_confidence else "review_needed_report"
        }

    # Scenario 1: General Report (No target_person_id)
    # 80%, 74%, 30%
    res1 = await mock_analyze_report([80.0, 74.0, 30.0], None)
    print("Scenario 1 (General 80, 74, 30):", res1)
    
    # Scenario 2: Missing Person Detail Report
    # 90%, 40%, 20%
    res2 = await mock_analyze_report([90.0, 40.0, 20.0], "person_1")
    print("Scenario 2 (Detail 90, 40, 20):", res2)
    
    # Scenario 3: Missing Person Detail Report, all < 75%
    # 70%, 40%, 20%
    res3 = await mock_analyze_report([70.0, 40.0, 20.0], "person_1")
    print("Scenario 3 (Detail 70, 40, 20):", res3)
    
    # Scenario 4: General Report, all < 75%
    # 70%, 40%, 20%
    res4 = await mock_analyze_report([70.0, 40.0, 20.0], None)
    print("Scenario 4 (General 70, 40, 20):", res4)

    # Scenario 5: Image 1 -> 29%, Image 2 -> 100%
    res5 = await mock_analyze_report([29.0, 100.0], None)
    print("Scenario 5 (General 29, 100):", res5)
    
    # Scenario 6: Image 1 -> 100%, Image 2 -> 29%
    res6 = await mock_analyze_report([100.0, 29.0], None)
    print("Scenario 6 (General 100, 29):", res6)
    
    # Let's see what happens to the return value of analyze_report
    # Does it return the correct object?
    # In main.py, look at the end of analyze_report:
    # return {
    #     "success": True,
    #     "report_id": report_id,
    #     "match_status": match_status,
    #     "ai_confidence": ai_confidence,
    #     "detected_person_id": best_person_id,
    #     "resource": "public_report" if is_high_confidence else "review_needed_report"
    # }

if __name__ == "__main__":
    asyncio.run(test_routing_logic())
