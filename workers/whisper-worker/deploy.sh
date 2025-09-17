#!/bin/bash

# Whisper Worker Deployment Script
# Deploys to a VPS/VM using Docker

set -e

# Configuration
REMOTE_HOST=${1:-"your-server.com"}
REMOTE_USER=${2:-"ubuntu"}
REMOTE_DIR="/opt/fluidez-worker"
DOCKER_IMAGE="fluidez-whisper-worker"

echo "🚀 Deploying Whisper Worker to $REMOTE_HOST"

# Build Docker image locally
echo "📦 Building Docker image..."
docker build -t $DOCKER_IMAGE:latest .

# Save Docker image
echo "💾 Saving Docker image..."
docker save $DOCKER_IMAGE:latest | gzip > whisper-worker.tar.gz

# Copy files to remote
echo "📤 Copying files to remote server..."
scp whisper-worker.tar.gz $REMOTE_USER@$REMOTE_HOST:/tmp/
scp docker-compose.prod.yml $REMOTE_USER@$REMOTE_HOST:/tmp/docker-compose.yml
scp .env.production $REMOTE_USER@$REMOTE_HOST:/tmp/.env

# Deploy on remote
echo "🔧 Deploying on remote server..."
ssh $REMOTE_USER@$REMOTE_HOST << 'ENDSSH'
  # Create directory
  sudo mkdir -p /opt/fluidez-worker
  cd /opt/fluidez-worker
  
  # Load Docker image
  echo "Loading Docker image..."
  docker load < /tmp/whisper-worker.tar.gz
  
  # Copy files
  sudo cp /tmp/docker-compose.yml .
  sudo cp /tmp/.env .
  
  # Stop existing container
  docker-compose down || true
  
  # Start new container
  echo "Starting container..."
  docker-compose up -d
  
  # Check logs
  echo "Checking logs..."
  docker-compose logs --tail=20
  
  # Cleanup
  rm /tmp/whisper-worker.tar.gz
  rm /tmp/docker-compose.yml
  rm /tmp/.env
ENDSSH

echo "✅ Deployment complete!"
echo "📋 Check worker status with: ssh $REMOTE_USER@$REMOTE_HOST 'cd /opt/fluidez-worker && docker-compose logs -f'"