# Pickle Bomb — Python RCE

A deliberately vulnerable **Docker CTF lab** that teaches insecure deserialisation
(`CWE-502`) through an ordinary-looking SaaS dashboard. Players exploit a Python
`pickle` deserialisation flaw in a "restore workspace" feature to achieve remote
code execution and recover a flag.

> ⚠️ **Vulnerable by design.** Run only on an isolated lab network or air-gapped
> host. **Never** expose it to the internet or a production environment.

![Difficulty](https://img.shields.io/badge/difficulty-intermediate-orange)
![Category](https://img.shields.io/badge/category-web%20%7C%20deserialisation-blue)
![CWE](https://img.shields.io/badge/CWE--502-insecure%20deserialisation-red)
![Docker](https://img.shields.io/badge/deploy-docker%20compose-2496ed)
![License](https://img.shields.io/badge/license-educational%20use-lightgrey)

---

## About

**Stackly** looks like a normal workspace/kanban SaaS — boards, a calendar, a
team page, settings. Hidden in a plausible real-world feature, **Portable
Workspace** (export your workspace to a token, restore it on another device), is
an insecure deserialisation vulnerability: the server deserialises the
user-supplied token with Python's `pickle`.

A junior developer "hardened" the import feature with a naive byte-level
blacklist. It blocks the single most copy-pasted exploit payload — and nothing
else. Your job is to get past it.

## The challenge

- **Find** the deserialisation sink behind the restore feature.
- **Weaponise** a pickle payload to achieve code execution.
- **Bypass** the naive blacklist filter using alternative pickle opcodes /
  encodings.
- **Retrieve** the flag — it lives only in the server's environment, so you must
  execute code to read it.

Flag format: `CMC{...}`

## What you'll learn

- Why `pickle` on untrusted input is remote code execution *by design*
- The pickle opcode model and the role of `__reduce__`
- How to defeat a signature/blacklist-based "fix" several independent ways
- The correct remediation — and why "filter the bad bytes" isn't one

## Quick start

```bash
git clone https://github.com/<your-org>/pickle-bomb-lab.git
cd pickle-bomb-lab

# (optional) set a flag for your cohort — edit docker-compose.yml -> FLAG=...
docker compose up -d --build
```

Then open the dashboard:

```
http://localhost:5000
```

Tear down when finished:

```bash
docker compose down
```

## Endpoints

| Method | Path                     | Purpose                                    |
|--------|--------------------------|--------------------------------------------|
| `GET`  | `/`                      | Dashboard UI                               |
| `GET`  | `/api/health`            | Health check                               |
| `POST` | `/api/session/save`      | Returns a **valid** token (study the format) |
| `POST` | `/api/session/restore`   | **Deserialises** the token — the attack surface |

Both API endpoints take and return JSON of the form `{"token": "<base64>"}`.

> **Tip:** export a legitimate workspace first and decode the token to see exactly
> what a valid pickle stream looks like. Then work out how to turn a restore into
> code execution — and how to get past the import filter.

## Project structure

```
pickle-bomb-lab/
├── docker-compose.yml        # one-command deploy, flag injected via env
├── Dockerfile
├── app/                      # the vulnerable Flask application
│   ├── app.py
│   ├── templates/index.html
│   └── static/
├── tests/verify.py           # instructor: end-to-end chain verification
├── docs/SOLUTION.md          # instructor: full walkthrough (SPOILERS)
└── README.md
```

## For instructors

- `docs/SOLUTION.md` — full solve walkthrough in finding-report format
  (contains the flag and every bypass; keep it out of participant hands).
- `tests/verify.py` — run against a live instance to confirm the whole chain
  before class: `python3 tests/verify.py` → `ALL CHECKS PASSED`.
- Change the flag per event via the `FLAG` environment variable in
  `docker-compose.yml`.
- For a strictly air-gapped run, enable the `internal: true` network in
  `docker-compose.yml` so the reverse-shell path is closed and participants must
  use the flag-read bypasses.

## Remediation (the takeaway)

The vulnerability is not the blocked bytes — it's calling `pickle.loads()` on
attacker-controlled data at all. `pickle` is a code-execution format by design,
and a byte blacklist can't fix it. Correct fixes, in order: deserialise with a
data-only format (**JSON**); if structure is needed, use schema validation;
**HMAC-sign** any token that must round-trip through the client and verify it
*before* parsing. "I filtered the bad payload" is not a remediation.

## Security & legal

This project is intended **solely** for authorised, offline cybersecurity
education and training. It is intentionally insecure. Do not deploy it on any
network you do not fully control, and do not use the techniques demonstrated here
against systems you are not explicitly authorised to test. The authors accept no
liability for misuse.

## License

Released for educational use. See `LICENSE`.

---

*Built for the Cyber MANTHAN Centre (CMC) training program.*
