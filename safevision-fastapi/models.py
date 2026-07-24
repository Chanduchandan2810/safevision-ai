from pydantic import BaseModel, Field, UUID4, field_validator
from typing import Literal
from datetime import datetime
from enum import Enum

class FoundMethodEnum(str, Enum):
    manual = "MANUAL"
    ai_detection = "AI_DETECTION"
    public_report = "PUBLIC_REPORT"
    police_patrol = "POLICE_PATROL"
    other = "OTHER"

class ResolvePersonRequest(BaseModel):
    found_method: FoundMethodEnum
    found_location: str = Field(..., min_length=1, max_length=500)
    resolution_notes: str | None = Field(default=None, max_length=2000)
    final_confidence: float | None = None
    final_detection_camera_id: UUID4 | None = None
    final_snapshot_url: str | None = None
    final_detection_time: datetime | None = None
    resolved_by_user_id: UUID4 | None = None

class RegisterPersonRequest(BaseModel):
    person_id: UUID4

class UpdatePersonRequest(BaseModel):
    person_id: UUID4

class UpdatePersonFullRequest(BaseModel):
    person_id: UUID4
    data: dict
    images: list[str] | None = None
    
    @field_validator("data")
    @classmethod
    def validate_data(cls, v):
        # We can't use root_validator in pydantic v2 easily without model_validator,
        # Let's just do a simple check.
        if "full_name" in v and isinstance(v["full_name"], str):
            if len(v["full_name"]) > 200: raise ValueError("Name too long")
            if len(v["full_name"]) == 0: raise ValueError("Name cannot be empty")
        if "description" in v and isinstance(v["description"], str) and len(v["description"]) > 2000:
            raise ValueError("Description too long")
        if "last_seen_location" in v and isinstance(v["last_seen_location"], str) and len(v["last_seen_location"]) > 500:
            raise ValueError("Location too long")
        return v

class RetryEmbeddingRequest(BaseModel):
    image_url: str | None = None

class CameraSyncRequest(BaseModel):
    action: str = Field(..., max_length=50)
    camera_id: UUID4 | None = None

class HealthComponent(BaseModel):
    status: Literal["up", "down"]
    latency_ms: float | None = None
    last_check: str
    error: str | None = None

class SystemHealthResponse(BaseModel):
    status: Literal["healthy", "degraded", "down"]
    timestamp: str
    components: dict[str, HealthComponent]

class AuthProfileRequest(BaseModel):
    name: str = Field(..., min_length=1, max_length=200)
    email: str = Field(..., max_length=200)
    role: str = Field(default="police", max_length=50)
    station_id: UUID4 | None = None

class ActivityLogRequest(BaseModel):
    user_id: str
    action: str = Field(..., max_length=200)
    target_type: str = Field(..., max_length=100)
    target_id: str = Field(..., max_length=200)
    details: str | None = None

class SyncResponse(BaseModel):
    synced: int
    removed: int
    errors: list[str]

class HealthResponse(BaseModel):
    status: str
    faiss_ready: bool
    total_persons: int
    total_embeddings: int

class HeartbeatRequest(BaseModel):
    pipeline_online: bool
    active_cameras: int
    processing_fps: float
    faiss_vector_count: int
    device: str = Field(..., max_length=100)
    uptime: float
    last_seen: str

class SystemHealthResponse(BaseModel):
    ai_online: bool
    pipeline_online: bool
    active_cameras: int
    processing_fps: float
    faiss_vector_count: int
    device: str
    uptime: float
    last_seen: str

class CameraCreateRequest(BaseModel):
    id: str | None = None
    camera_name: str = Field(..., min_length=1, max_length=200)
    location: str
    stream_url: str | None = None
    snapshot_url: str | None = None
    latitude: float | None = None
    longitude: float | None = None
    station_id: UUID4 | None = None
    district: str | None = None
    state: str | None = None
    is_online: bool | None = None
    status: str = "online"

class CameraUpdateRequest(BaseModel):
    camera_name: str | None = Field(None, min_length=1, max_length=200)
    location: str | None = None
    stream_url: str | None = None
    snapshot_url: str | None = None
    latitude: float | None = None
    longitude: float | None = None
    station_id: UUID4 | None = None
    district: str | None = None
    state: str | None = None
    is_online: bool | None = None
    status: str | None = None

class CameraAccessRequest(BaseModel):
    camera_id: str
    station_id: UUID4

class MissingPersonCreateRequest(BaseModel):
    full_name: str = Field(..., min_length=1, max_length=200)
    age: int = Field(..., ge=1, le=150)
    gender: str = Field(..., max_length=50)
    description: str = Field(..., min_length=1, max_length=2000)
    last_seen_location: str = Field(..., min_length=1, max_length=500)
    last_seen_date: str  # ISO 8601 date string
    police_station_id: UUID4
    status: str = Field(default="missing", max_length=50)
    images: list[str] = Field(default_factory=list)

class AlertUpdateRequest(BaseModel):
    status: str | None = None
    confidence: float | None = None
    location: str | None = None
from typing import Optional

class PublicReportUpdateRequest(BaseModel):
    status: Optional[str] = None
    review_notes: Optional[str] = None
    linked_person_id: Optional[str] = None
    detected_person_id: Optional[str] = None
    match_status: Optional[str] = None
    resolved_at: Optional[str] = None
    resolved_by: Optional[str] = None

    class Config:
        from_attributes = True

class StationStatusUpdate(BaseModel):
    approval_status: str
