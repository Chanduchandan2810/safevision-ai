from models import ResolvePersonRequest
from pydantic import ValidationError

try:
    ResolvePersonRequest(**{
        "found_method": "manual",
        "found_location": "nm",
        "resolved_by_user_id": ""
    })
except ValidationError as e:
    print("resolved_by_user_id = ''")
    print(e.json())

try:
    ResolvePersonRequest(**{
        "found_method": "manual",
        "found_location": "nm",
        "final_detection_camera_id": ""
    })
except ValidationError as e:
    print("final_detection_camera_id = ''")
    print(e.json())
