# Pickle Bomb — Python RCE

A deliberately vulnerable Docker lab for authorised, offline cybersecurity
training. It presents an ordinary-looking SaaS workspace dashboard ("Stackly")
whose **Restore workspace** feature deserialises a user-supplied session-state
token with Python `pickle`.

> ⚠️ **Vulnerable by design.** Run only on an isolated lab network or
> air-gapped host. Never expose it to the internet or a production environment.

---

## Scenario (player brief)

Stackly lets you export your workspace to a portable token and restore it on
another device. Tokens are base64 blobs. A junior developer "secured" the
import feature after reading about pickle attacks, but the fix is… thin.

**Your objective:** achieve remote code execution through the restore feature
and recover the flag. The flag is **not** on disk — it lives only in the
server process's environment, so you must execute code to read it.

Format: `CMC{...}`

---

## What you get

```
pickle-bomb-lab/
├── docker-compose.yml        # one-command deploy, flag injected via env
├── Dockerfile
├── app/                      # the vulnerable Flask application
│   ├── app.py
│   ├── templates/index.html
│   └── static/
├── tests/verify.py           # instructor: end-to-end chain verification
└── docs/SOLUTION.md          # instructor: full walkthrough (spoilers)
```

---

## Deploy

```bash
cd pickle-bomb-lab

# set the flag for your cohort (edit docker-compose.yml, or override here)
docker compose up -d --build

# dashboard now at:
#   http://localhost:5000
```

Change the flag per event in `docker-compose.yml` (`FLAG=...`).

To tear down:

```bash
docker compose down
```

---

## The endpoints

| Method | Path                    | Purpose                                     |
|--------|-------------------------|---------------------------------------------|
| GET    | `/`                     | Dashboard UI                                |
| GET    | `/api/health`           | Health check                                |
| POST   | `/api/session/save`     | Returns a **valid** token (study the format)|
| POST   | `/api/session/restore`  | **Deserialises** the token — the attack surface |

Both API endpoints take/return JSON: `{"token": "<base64>"}`.

Start by exporting a legitimate workspace from the UI (or `POST
/api/session/save`) and decoding it to see exactly what a valid pickle stream
looks like. Then work out how to turn a restore into code execution — and how
to get past the import filter that blocks the obvious attempt.

Hints, full exploit scripts, a reverse-shell variant, root cause and the fix
are in `docs/SOLUTION.md` (instructors only).

---

## Difficulty

Intermediate. Assumes familiarity with HTTP APIs and basic Python. Teaches
insecure deserialisation, the `pickle` opcode model, `__reduce__`, and why
byte-level blacklists are not a defence.
