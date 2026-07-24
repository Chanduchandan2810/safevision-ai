import requests

def run_live_test():
    url = "http://127.0.0.1:8000/analyze-report"
    
    data = {
        "reporter_name": "Live Test User",
        "reporter_phone": "1234567890",
        "location_text": "Live Test Location",
        "latitude": "12.34",
        "longitude": "56.78",
        "notes": "Testing live exception",
    }
    
    # Send image_urls multiple times if needed, here just once
    # requests handles this nicely with tuples for data
    form_data = list(data.items()) + [("image_urls", "https://jizyvirhxxvbpxbbdbzq.supabase.co/storage/v1/object/public/missing-person-images/ee831957-71ce-4b1a-bcac-f27d24a8f97a.jpeg")]
    
    print(f"Sending POST request to {url}...")
    try:
        resp = requests.post(url, data=form_data, timeout=60.0)
        print(f"Status Code: {resp.status_code}")
        print(f"Response: {resp.text}")
    except Exception as e:
        print(f"Request failed: {e}")

if __name__ == "__main__":
    run_live_test()
