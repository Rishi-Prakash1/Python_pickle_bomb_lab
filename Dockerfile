# Pickle Bomb — Python RCE  |  CTF training lab
FROM python:3.12-slim

# Keep Python output unbuffered so logs show up live during a session.
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

WORKDIR /opt/stackly

COPY app/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY app/ /opt/stackly/

# Run as a low-privilege user. The flag is readable from this user's
# environment, so pickle RCE is enough to retrieve it — no root needed.
RUN useradd --create-home --shell /usr/sbin/nologin stackly
USER stackly

EXPOSE 5000

# 1 worker keeps the lab deterministic for a classroom; threads allow a
# reverse shell to hold a connection while the UI stays responsive.
CMD ["gunicorn", "--bind", "0.0.0.0:5000", "--workers", "1", "--threads", "4", "--timeout", "120", "app:app"]
