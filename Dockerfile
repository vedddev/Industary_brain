# The website and the API in one container. Everything that must survive a new release is under /data.
FROM node:24-slim AS website
WORKDIR /site
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

FROM python:3.11-slim
WORKDIR /app
COPY backend/requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt
COPY backend/app.py ./
COPY backend/src ./src
COPY backend/samples ./samples
COPY --from=website /site/dist ./website

ENV APP_ENV=production \
    TRUST_PROXY=true \
    PYTHONUNBUFFERED=1 \
    ANONYMIZED_TELEMETRY=False \
    FRONTEND_DIR=/app/website \
    UPLOAD_DIR=/data/uploads \
    VECTORSTORE_DIR=/data/vectorstore \
    DATABASE_URL=sqlite:////data/auth.sqlite3

# One process: the search index and the sign-in limits live in it. PORT is set by the host.
CMD ["python", "app.py"]
