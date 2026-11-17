FROM python:3.11-slim

WORKDIR /app

# Install system dependencies for Pillow, Shapely, OpenCV/image ops
RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
    libmagic1 \
    libgeos-dev \
    && rm -rf /var/lib/apt/lists/*

# Copy requirements
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copy backend source and ml package
COPY . /app/backend/
COPY ../ml /app/ml/
COPY ../config /app/config/
COPY ../data /app/data/

WORKDIR /app/backend

ENV PYTHONPATH="/app:/app/backend"
ENV APP_ENV="production"
ENV PORT=8000

EXPOSE 8000

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
