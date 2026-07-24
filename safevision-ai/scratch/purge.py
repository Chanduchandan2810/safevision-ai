import os
import re

def purge_unidentified(dir_path):
    for root, _, files in os.walk(dir_path):
        for file in files:
            if file.endswith('.ts') or file.endswith('.tsx'):
                file_path = os.path.join(root, file)
                try:
                    with open(file_path, 'r', encoding='utf-8') as f:
                        content = f.read()

                    # Replacements
                    new_content = content
                    
                    # 1. AdminSidebar
                    new_content = re.sub(r'href: \'/admin/unidentified-persons\',.*?\n', '', new_content)
                    new_content = new_content.replace('unidentified_person', 'review_needed')
                    new_content = new_content.replace('unidentified persons', 'needs review')
                    new_content = new_content.replace('Unidentified Persons', 'Needs Review')
                    new_content = new_content.replace('Unidentified persons', 'Needs review')
                    new_content = new_content.replace('Unidentified', 'Needs Review')
                    new_content = new_content.replace('unidentified', 'needs_review')
                    
                    if new_content != content:
                        with open(file_path, 'w', encoding='utf-8') as f:
                            f.write(new_content)
                        print(f"Updated: {file_path}")
                except Exception as e:
                    print(f"Error on {file_path}: {e}")

purge_unidentified(r'c:\missing person antigravity\safevision-ai\src')
