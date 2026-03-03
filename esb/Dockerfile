# =============================================================================
# Enterprise Service Bus — Gateway Dockerfile
# Multi-stage build:
#   Stage 1 (builder) — install deps into a venv
#   Stage 2 (runtime) — copy venv only, no build tools in the final image
# =============================================================================

# ── Stage 1: builder ─────────────────────────────────────────────────────────
FROM python:3.12-slim AS builder

WORKDIR /build

# System build-time deps (gcc needed for some C-extension wheels)
RUN apt-get update \
    && apt-get install -y --no-install-recommends gcc libffi-dev \
    && rm -rf /var/lib/apt/lists/*

# Create an isolated virtual environment so the runtime stage only needs
# to copy /venv — no pip, setuptools, or build tools travel with it.
RUN python -m venv /venv
ENV PATH="/venv/bin:$PATH"

# Install Python deps into the venv (layer-cached unless requirements change)
COPY requirements.txt .
RUN pip install --no-cache-dir --upgrade pip \
    && pip install --no-cache-dir -r requirements.txt


# ── Stage 2: runtime ─────────────────────────────────────────────────────────
FROM python:3.12-slim AS runtime

LABEL maintainer="platform-team@yourcompany.com" \
      description="Enterprise Service Bus — API Gateway" \
      version="1.0.0"

WORKDIR /app

# Minimal runtime system deps
RUN apt-get update \
    && apt-get install -y --no-install-recommends curl \
    && rm -rf /var/lib/apt/lists/*

# Copy only the pre-built venv from the builder stage
COPY --from=builder /venv /venv
ENV PATH="/venv/bin:$PATH" \
    PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PYTHONFAULTHANDLER=1

# Copy application source
COPY . .

# Drop root — run as a dedicated non-privileged user
RUN useradd -m -u 1000 -s /sbin/nologin esb \
    && chown -R esb:esb /app
USER esb

EXPOSE 8000

# Liveness probe: hits the /health endpoint every 15 seconds
HEALTHCHECK --interval=15s --timeout=5s --start-period=15s --retries=3 \
    CMD curl -f http://localhost:8000/health || exit 1

# Use sh -c so shell variable expansion works if WORKERS env var is set
# at container runtime.  Default: 4 workers.
CMD ["sh", "-c", "uvicorn gateway.main:app \
        --host 0.0.0.0 \
        --port 8000 \
        --workers ${WORKERS:-4} \
        --log-level info \
        --no-access-log"]

