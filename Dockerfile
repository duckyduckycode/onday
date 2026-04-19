FROM node:20-slim

# Install ffmpeg and python3 + numpy/scipy/soundfile for beat generation
RUN apt-get update && apt-get install -y --no-install-recommends \
    ffmpeg \
    python3 \
    python3-pip \
    python3-venv \
    fonts-dejavu-core \
    && rm -rf /var/lib/apt/lists/*

# Set up Python venv with audio dependencies
RUN python3 -m venv /opt/beatgen && \
    /opt/beatgen/bin/pip install --no-cache-dir numpy scipy soundfile && \
    ln -sf /opt/beatgen/bin/python3 /usr/local/bin/beatgen-python

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --production

COPY . .
RUN npm run build

# Create data directories
RUN mkdir -p /app/clips /app/montages /app/music

# Data volumes
VOLUME ["/app/clips", "/app/montages", "/app/music", "/app/onday.db"]

ENV NODE_ENV=production
ENV PORT=3000
ENV PYTHON_PATH=/usr/local/bin/beatgen-python

EXPOSE 3000

CMD ["node", "node_modules/.bin/next", "start"]
