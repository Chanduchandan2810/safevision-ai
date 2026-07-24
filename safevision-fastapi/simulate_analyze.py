import requests

def test_analyze():
    url = "http://127.0.0.1:8000/analyze-report"
    
    # We can send multiple image_urls by using a list of tuples for the same key
    form_data = [
        ("reporter_name", "Test Citizen"),
        ("reporter_phone", "1234567890"),
        ("location_text", "Test Location"),
        ("latitude", "12.34"),
        ("longitude", "56.78"),
        ("notes", "Testing the pipeline"),
        ("image_urls", "https://example.com/image1.jpg"),
        ("image_urls", "https://example.com/image2.jpg"),
        ("image_urls", "https://example.com/image3.jpg"),
    ]

    try:
        print("Sending POST request to /analyze-report...")
        response = requests.post(url, data=form_data, timeout=30.0)
        print(f"Status Code: {response.status_code}")
        print(f"Response: {response.text}")
    except Exception as e:
        print(f"Request failed: {e}")

if __name__ == "__main__":
    test_analyze()
