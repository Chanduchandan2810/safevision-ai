import os
import glob

history_dir = r"C:\Users\CHANDAN\AppData\Roaming\Code\User\History"
found = False
for root, dirs, files in os.walk(history_dir):
    for file in files:
        path = os.path.join(root, file)
        try:
            with open(path, 'r', encoding='utf-8') as f:
                content = f.read()
                if "def restore_review_report" in content:
                    print(f"Found in {path}")
                    # Save a copy to the workspace
                    with open("main_backup_recovered.py", "w", encoding='utf-8') as out_f:
                        out_f.write(content)
                    found = True
                    break
        except Exception:
            pass
    if found:
        break
if not found:
    print("Not found in VS Code history.")
