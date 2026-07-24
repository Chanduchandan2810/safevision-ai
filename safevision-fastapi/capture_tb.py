import asyncio
from fastapi.testclient import TestClient
from unittest.mock import patch, MagicMock
import numpy as np

def run_traceback():
    import main
    client = TestClient(main.app)
    
    with patch("main.FacePipeline") as MockPipeline, \
         patch("main.FaceSearchEngine") as MockSearch:
         
        mock_pipe_inst = MagicMock()
        mock_pipe_inst.get_embedding_from_bytes.return_value = np.array([0.1] * 128)
        MockPipeline.get_instance.return_value = mock_pipe_inst
        
        mock_search_inst = MagicMock()
        mock_search_inst.search.return_value = {"conf": 85.0, "person_id": "mock_id_123"}
        MockSearch.get_instance.return_value = mock_search_inst
        
        class MockResponse:
            def __init__(self):
                self.content = b"fake_image"
            def raise_for_status(self):
                pass
                
        class MockAsyncClient:
            async def __aenter__(self): return self
            async def __aexit__(self, exc_type, exc_val, exc_tb): pass
            async def get(self, *args, **kwargs): return MockResponse()

        with patch("httpx.AsyncClient", return_value=MockAsyncClient()):
            data = [
                ("reporter_name", "Test"),
                ("reporter_phone", "123"),
                ("location_text", "Loc"),
                ("notes", "Testing"),
                ("image_urls", "https://example.com/img1.jpg")
            ]
            
            # Remove the try/except temporarily in memory if possible, or just look at what it prints
            print("Sending POST...")
            resp = client.post("/analyze-report", data=data)
            print("Response:", resp.json())

if __name__ == "__main__":
    run_traceback()
