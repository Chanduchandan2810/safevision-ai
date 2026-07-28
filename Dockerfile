# Use official Python 3.10 slim bookworm as the base image
FROM python:3.10-slim-bookworm

# Set sensible environment variables
ENV PYTHONDONTWRITEBYTECODE=1
ENV PYTHONUNBUFFERED=1

# Create a non-root user and group
RUN groupadd -r appuser && useradd -r -g appuser -m appuser

# Install minimum required Linux packages for OpenCV and ONNX
# Then clean up the apt cache to reduce image size
RUN apt-get update && apt-get install -y --no-install-recommends \
    libgl1-mesa-glx \
    libglib2.0-0 \
    curl \
    && apt-get clean \
    && rm -rf /var/lib/apt/lists/*

# Create application directory and set permissions
RUN mkdir /app && chown appuser:appuser /app
WORKDIR /app

# Switch to the non-root user
USER appuser

# Add local bin to PATH for pip installed packages
ENV PATH="/home/appuser/.local/bin:${PATH}"

# Copy only the requirements file first to leverage Docker layer caching
COPY --chown=appuser:appuser safevision-fastapi/requirements.txt /app/safevision-fastapi/requirements.txt

# Install Python dependencies (runs as appuser, installed to ~/.local)
RUN pip install --no-cache-dir --user -r /app/safevision-fastapi/requirements.txt

# Copy the minimum required source code
COPY --chown=appuser:appuser safevision-fastapi /app/safevision-fastapi
COPY --chown=appuser:appuser missing-person-system /app/missing-person-system

# Ensure the InsightFace model directory exists and is writable by the user
RUN mkdir -p /home/appuser/.insightface/models

# Expose the FastAPI port
EXPOSE 8000

# Set the working directory to the FastAPI backend
WORKDIR /app/safevision-fastapi

# Add a Healthcheck to verify the server is running
HEALTHCHECK --interval=30s --timeout=5s --start-period=60s --retries=3 \
    CMD curl -f http://127.0.0.1:8000/health || exit 1

# Start Uvicorn
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]
