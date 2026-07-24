import json

with open(r'C:\Users\CHANDAN\.gemini\antigravity\brain\6c967d75-9f5a-4537-a4a0-b1d388f20c62\.system_generated\logs\transcript_full.jsonl', 'r', encoding='utf-8') as f:
    for line in f:
        try:
            data = json.loads(line)
            if 'tool_calls' in data:
                for tc in data['tool_calls']:
                    args = tc.get('args', {})
                    if isinstance(args, str):
                        try:
                            args = json.loads(args)
                        except:
                            continue
                    if isinstance(args, dict):
                        file_path = str(args.get('TargetFile', '')) or str(args.get('AbsolutePath', ''))
                        if 'main.py' in file_path and tc['name'] in ['write_to_file', 'replace_file_content', 'multi_replace_file_content', 'run_command']:
                            print(f"Step {data.get('step_index')}: {tc['name']}")
                            if tc['name'] == 'write_to_file':
                                print("Wrote to file")
                            elif 'replace_file_content' in tc['name']:
                                print("Replaced file content")
                            elif tc['name'] == 'run_command':
                                cmd = args.get('CommandLine', '')
                                if 'python' in cmd or 'bash' in cmd or 'sed' in cmd:
                                    print(f"Run command: {cmd[:100]}")
        except Exception as e:
            pass
