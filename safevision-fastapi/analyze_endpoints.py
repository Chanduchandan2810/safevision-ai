import os
import re

backend_path = r'c:\missing person antigravity\safevision-fastapi'
frontend_path = r'c:\missing person antigravity\safevision-ai\src'

# Check for websocket routes in main.py
with open(os.path.join(backend_path, 'main.py'), 'r', encoding='utf-8') as f:
    main_py = f.read()

print('--- WEBSOCKET ROUTES ---')
ws_routes = re.findall(r'@app\.websocket\([^)]+\)', main_py)
for route in ws_routes:
    print(route)
    
print('--- TIMELINE / NOTIFICATION ROUTES ---')
other_routes = re.findall(r'@app\.(?:get|post|put|delete)\([^)]*(?:timeline|notification)[^)]*\)', main_py)
for route in other_routes:
    print(route)

print('--- ALERTS ROUTES ---')
alert_routes = re.findall(r'@app\.(?:get|post|put|delete)\([^)]*(?:alert)[^)]*\)', main_py)
for route in alert_routes:
    print(route)
    
print('--- FRONTEND ENDPOINT CALLS ---')
endpoint_calls = set()
for root, _, files in os.walk(frontend_path):
    for file in files:
        if file.endswith(('.ts', '.tsx')):
            with open(os.path.join(root, file), 'r', encoding='utf-8') as f:
                content = f.read()
                matches = re.findall(r'(?:fetch|axios|apiClient)\.(?:get|post|put|delete|patch)\([\'"]([^\'"]+)[\'"]', content)
                for match in matches:
                    endpoint_calls.add(match)
                # Also find fetch('url'
                fetch_matches = re.findall(r'fetch\([\'"]([^\'"]+)[\'"]', content)
                for match in fetch_matches:
                    endpoint_calls.add(match)
                # Template literals with /api/v1/
                tl_matches = re.findall(r'`(/api/v1/[^`]+)`', content)
                for match in tl_matches:
                    # Strip interpolations for basic route shape
                    shape = re.sub(r'\$\{[^}]+\}', '{id}', match)
                    endpoint_calls.add(shape)

for call in sorted(endpoint_calls):
    print(call)
