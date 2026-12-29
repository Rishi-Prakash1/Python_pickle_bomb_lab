"""
Stackly — Workspace Dashboard  (CTF training lab: "Pickle Bomb — Python RCE")

This is a deliberately vulnerable application built for authorised, offline
cybersecurity training. It simulates an ordinary SaaS productivity dashboard
whose "Restore workspace" feature deserialises a user-supplied session-state
token with pickle. Do NOT deploy on a reachable network.
"""

import os
import base64
import pickle

from flask import Flask, request, jsonify, render_template

app = Flask(__name__)

# The flag lives only in the process environment. RCE is required to read it.
FLAG = os.environ.get("FLAG", "CMC{set_the_FLAG_env_var_in_docker-compose}")

# App version shown in the UI — makes the site feel like a real product.
APP_VERSION = "2.4.1"

# ---------------------------------------------------------------------------
#  "Security" filter  (intentionally naive — this is the thing players bypass)
#
#  Classic malicious pickles call os.system via the GLOBAL opcode. In a
#  protocol-0 stream that renders literally as:  c os\nsystem\n  -> bytes b'cos'
#  A junior dev "hardened" the import feature by rejecting any token whose raw
#  bytes contain b'cos'. That blocks the textbook payload but nothing else:
#  GLOBAL with a different module (posix.system -> b'cposix'), the INST opcode
#  (b'ios'), or protocol-2 STACK_GLOBAL (\x93, module/name pushed as strings)
#  all sail straight past it.
# ---------------------------------------------------------------------------
BLACKLIST = [b"cos"]


def _blacklisted(raw: bytes):
    for bad in BLACKLIST:
        if bad in raw:
            return bad
    return None


# ---------------------------------------------------------------------------
#  UI
# ---------------------------------------------------------------------------
@app.route("/")
def index():
    return render_template("index.html", version=APP_VERSION)


@app.route("/api/health")
def health():
    return jsonify({"status": "ok", "service": "stackly-dashboard", "version": APP_VERSION})


# ---------------------------------------------------------------------------
#  Session-state API
# ---------------------------------------------------------------------------
@app.route("/api/session/save", methods=["POST"])
def save_session():
    """
    Serialise the user's current workspace state into a portable token so it
    can be carried between devices. This is the *legitimate* feature and shows
    players exactly what a valid token looks like (base64 of a pickle stream).
    """
    body = request.get_json(silent=True) or {}
    state = {
        "theme": body.get("theme", "light"),
        "layout": body.get("layout", "grid"),
        "boards": body.get("boards", ["Today", "Backlog", "Done"]),
        "sidebar_collapsed": bool(body.get("sidebar_collapsed", False)),
        "last_board": body.get("last_board", "Today"),
    }
    token = base64.b64encode(pickle.dumps(state)).decode()
    return jsonify({"status": "ok", "token": token})


@app.route("/api/session/restore", methods=["POST"])
def restore_session():
    """
    Restore a workspace from a session-state token.

    VULNERABILITY: the token is base64-decoded and handed straight to
    pickle.loads(), so any attacker-controlled pickle executes on unpickling.
    The only guard is the naive b'cos' byte blacklist above.
    """
    body = request.get_json(silent=True) or {}
    token = body.get("token", "")

    if not token:
        return jsonify({"status": "error", "message": "No session token provided."}), 400

    try:
        raw = base64.b64decode(token, validate=True)
    except Exception:
        return jsonify({"status": "error", "message": "Session token is not valid base64."}), 400

    bad = _blacklisted(raw)
    if bad is not None:
        return (
            jsonify({
                "status": "error",
                "message": "Session token rejected by security filter.",
                "detail": f"Disallowed byte sequence detected: {bad!r}",
            }),
            403,
        )

    try:
        state = pickle.loads(raw)  # <-- insecure deserialisation
    except Exception as exc:
        return jsonify({"status": "error", "message": f"Could not restore session: {exc}"}), 400

    return jsonify({
        "status": "ok",
        "message": "Workspace restored.",
        "state": str(state),
    })


if __name__ == "__main__":
    # 0.0.0.0 so it is reachable from the host when run in Docker.
    app.run(host="0.0.0.0", port=5000)
