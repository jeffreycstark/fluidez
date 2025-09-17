# Use Python slim image for smaller size
FROM python:3.11-slim

# Install system dependencies for audio processing and uv
RUN apt-get update && apt-get install -y \
    ffmpeg \
    gcc \
    g++ \
    curl \
    && rm -rf /var/lib/apt/lists/*

# Install uv
RUN curl -LsSf https://astral.sh/uv/install.sh | sh
ENV PATH="/root/.local/bin:${PATH}"

# Set working directory
WORKDIR /app

# Copy project files for uv
COPY pyproject.toml uv.lock ./

# Install Python dependencies using uv
RUN uv sync --frozen --no-dev

# Create directory for model downloads
RUN mkdir -p /app/models

# Copy worker script
COPY worker.py .

# Create non-root user for security
RUN useradd -m -u 1000 worker && \
    chown -R worker:worker /app

USER worker

# Set environment variables
ENV PYTHONUNBUFFERED=1
ENV WHISPER_MODEL=small
ENV DEVICE=cpu
ENV COMPUTE_TYPE=int8
ENV POLL_INTERVAL=5
ENV BATCH_SIZE=1

# Run the worker
CMD ["python", "worker.py"]