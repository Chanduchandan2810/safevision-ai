import os
from supabase import create_client

url = os.environ.get("SUPABASE_URL", "")
key = os.environ.get("SUPABASE_KEY", "")

# We need the real URL and key to run this, let's read them from .env first.
