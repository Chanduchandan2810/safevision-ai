from models import ResolvePersonRequest
from pydantic import ValidationError

try:
    ResolvePersonRequest(**{
        "found_method": "manual",
        "found_location": "nm",
        "resolved_by_user_id": "CHGniRDJzLUacJs20a35cRTbs4r1"
    })
except ValidationError as e:
    print(e.json())
