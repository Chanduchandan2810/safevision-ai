import os
import psycopg2
from dotenv import load_dotenv

load_dotenv()

def query_db():
    conn = psycopg2.connect(os.environ.get('DATABASE_URL'))
    cur = conn.cursor()
    
    print("--- ENUM VALUES for found_method_type ---")
    cur.execute("""
        SELECT e.enumlabel
        FROM pg_enum e
        JOIN pg_type t ON e.enumtypid = t.oid
        WHERE t.typname = 'found_method_type'
    """)
    for row in cur.fetchall():
        print(row[0])
        
    print("\n--- RESOLVED_CASES SCHEMA ---")
    cur.execute("""
        SELECT column_name, data_type, udt_name
        FROM information_schema.columns
        WHERE table_name = 'resolved_cases'
    """)
    for row in cur.fetchall():
        print(row)

if __name__ == "__main__":
    query_db()
