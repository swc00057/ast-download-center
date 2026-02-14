#!/bin/bash
# deploy.sh — Universal deployment for download-center
#
# Usage:
#   ./deploy.sh <mode> [options]
#
# Modes:
#   local              Build standalone, run locally with Node.js
#   local-docker       Build Docker image, run locally with Docker Compose
#   remote             Build standalone, deploy to remote server
#   remote-docker      Build Docker image, deploy to remote server
#
# Configuration: .env file (cp .env.example .env)
#   DEPLOY_HOST    Remote SSH target
#   DEPLOY_PORT    SSH port
#   DEPLOY_DIR     Remote app directory
#   DOCKER_DIR     Remote Docker Compose dir
#   REMOTE_DOCKER  Docker binary on remote
#   IMAGE_NAME     Docker image name
#   REMOTE_COMPOSE Remote compose file path (if using existing compose file)
#
# Examples:
#   ./deploy.sh local
#   ./deploy.sh local-docker
#   ./deploy.sh remote-docker
set -e

# ─── Load .env if exists ───
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
[ -f "$SCRIPT_DIR/.env" ] && source "$SCRIPT_DIR/.env"

# ─── Configuration ───
DEPLOY_HOST="${DEPLOY_HOST:-}"
DEPLOY_PORT="${DEPLOY_PORT:-22}"
DEPLOY_DIR="${DEPLOY_DIR:-}"
DOCKER_DIR="${DOCKER_DIR:-}"
REMOTE_DOCKER="${REMOTE_DOCKER:-/usr/local/bin/docker}"
IMAGE_NAME="${IMAGE_NAME:-download-center:latest}"
REMOTE_COMPOSE="${REMOTE_COMPOSE:-}"

MODE="${1:-}"

# ─── Colors ───
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
CYAN='\033[0;36m'
NC='\033[0m'

info()  { echo -e "${CYAN}===${NC} $*"; }
ok()    { echo -e "${GREEN}===${NC} $*"; }
warn()  { echo -e "${YELLOW}===${NC} $*"; }
err()   { echo -e "${RED}===${NC} $*" >&2; }

usage() {
  echo "Usage: $0 <mode>"
  echo ""
  echo "Modes:"
  echo "  local            Build and run locally with Node.js"
  echo "  local-docker     Build and run locally with Docker"
  echo "  remote           Build and deploy standalone to remote server"
  echo "  remote-docker    Build Docker image and deploy to remote server"
  echo ""
  echo "Configuration: cp .env.example .env"
  echo "  DEPLOY_HOST=${DEPLOY_HOST:-(not set)}"
  echo "  DEPLOY_PORT=${DEPLOY_PORT:-22}"
  echo "  DEPLOY_DIR=${DEPLOY_DIR:-(not set)}"
  echo "  DOCKER_DIR=${DOCKER_DIR:-(not set)}"
  exit 1
}

# ─── Build Functions ───

build_standalone() {
  info "Building Next.js (standalone)..."
  npm run build

  info "Copying static assets..."
  cp -r public .next/standalone/public
  cp -r .next/static .next/standalone/.next/static

  ok "Standalone build ready: .next/standalone/"
}

build_docker() {
  info "Building Docker image: $IMAGE_NAME"
  docker build -t "$IMAGE_NAME" .
  ok "Docker image built"
}

# ─── Deploy: local ───

deploy_local() {
  build_standalone

  echo ""
  ok "Build complete!"
  echo ""
  echo "Start the server:"
  echo "  node .next/standalone/server.js"
  echo ""
  echo "Required env vars (set in shell or .env.local):"
  echo "  FILES_ROOT=/path/to/files"
  echo ""
  echo "Optional:"
  echo "  PORT=3000  DATA_DIR=./data  APP_DIR_NAME=download-center"
  echo "  ADMIN_USERNAME=admin  ADMIN_PASSWORD=admin"
}

# ─── Deploy: local-docker ───

deploy_local_docker() {
  build_docker

  if [ ! -f "$SCRIPT_DIR/download-center.yml" ]; then
    err "download-center.yml not found"
    exit 1
  fi

  info "Starting container..."
  docker compose -f "$SCRIPT_DIR/download-center.yml" up -d download-center

  echo ""
  ok "Running! Access: http://localhost:3000"
}

# ─── Validation ───

require_remote_vars() {
  local missing=()
  [ -z "$DEPLOY_HOST" ] && missing+=("DEPLOY_HOST")
  [ -z "$DEPLOY_DIR" ]  && missing+=("DEPLOY_DIR")
  if [ ${#missing[@]} -gt 0 ]; then
    err "Missing required variables: ${missing[*]}"
    err "Set them in .env (cp .env.example .env)"
    exit 1
  fi
}

require_docker_vars() {
  local missing=()
  [ -z "$DEPLOY_HOST" ] && missing+=("DEPLOY_HOST")
  [ -z "$DOCKER_DIR" ]  && missing+=("DOCKER_DIR")
  if [ ${#missing[@]} -gt 0 ]; then
    err "Missing required variables: ${missing[*]}"
    err "Set them in .env (cp .env.example .env)"
    exit 1
  fi
}

# ─── Deploy: remote ───

deploy_remote() {
  require_remote_vars
  build_standalone

  local ARCHIVE="standalone.tar.gz"

  info "Target: ${DEPLOY_HOST}:${DEPLOY_DIR}"

  # Ensure remote directory exists
  ssh -p "$DEPLOY_PORT" "$DEPLOY_HOST" "mkdir -p $DEPLOY_DIR/.next"

  info "Packaging standalone build..."
  tar czf "$ARCHIVE" -C .next standalone
  echo "  Archive size: $(du -h "$ARCHIVE" | cut -f1)"

  info "Transferring to server..."
  scp -P "$DEPLOY_PORT" "$ARCHIVE" "$DEPLOY_HOST:$DEPLOY_DIR/"

  # Transfer .env for app runtime configuration (backup existing before overwrite)
  if [ -f "$SCRIPT_DIR/.env" ]; then
    ssh -p "$DEPLOY_PORT" "$DEPLOY_HOST" \
      "[ -f $DEPLOY_DIR/.env ] && cp $DEPLOY_DIR/.env $DEPLOY_DIR/.env_bak || true" 2>/dev/null
    scp -P "$DEPLOY_PORT" "$SCRIPT_DIR/.env" "$DEPLOY_HOST:$DEPLOY_DIR/.env"
  fi

  info "Extracting and restarting on remote..."
  ssh -p "$DEPLOY_PORT" "$DEPLOY_HOST" bash -s "$DEPLOY_DIR" << 'REMOTE_SCRIPT'
    APP_DIR="$1"
    cd "$APP_DIR"

    # Extract new build
    rm -rf .next/standalone
    mkdir -p .next
    tar xzf standalone.tar.gz -C .next
    rm -f standalone.tar.gz

    # Copy static assets
    cp -r public .next/standalone/public 2>/dev/null || true
    mkdir -p .next/standalone/.next
    cp -r .next/static .next/standalone/.next/static 2>/dev/null || true

    # Restart: try systemd first, then PM2, then download-center.sh, then manual
    if systemctl is-active --quiet download-center 2>/dev/null; then
      sudo systemctl restart download-center
      echo "Restarted via systemd"
    elif command -v pm2 &>/dev/null && pm2 describe download-center &>/dev/null; then
      pm2 restart download-center
      echo "Restarted via PM2"
    elif [ -f "$APP_DIR/download-center.sh" ]; then
      bash "$APP_DIR/download-center.sh" restart
      echo "Restarted via download-center.sh"
    else
      # Kill old process and start new one
      pkill -f "node.*server.js" 2>/dev/null || true
      sleep 1
      cd .next/standalone
      # Load app configuration from .env
      [ -f "$APP_DIR/.env" ] && { set -a; source "$APP_DIR/.env"; set +a; }
      export DATA_DIR="${DATA_DIR:-$APP_DIR/data}"
      nohup node server.js > "$APP_DIR/server.log" 2>&1 &
      echo "Started node process (PID: $!)"
    fi
REMOTE_SCRIPT

  rm -f "$ARCHIVE"

  local HOST_IP="${DEPLOY_HOST##*@}"
  echo ""
  ok "Deployed! Access: http://${HOST_IP}:3000"
}

# ─── Deploy: remote-docker ───

deploy_remote_docker() {
  require_docker_vars
  build_docker

  local ARCHIVE="download-center.tar.gz"

  info "Target: ${DEPLOY_HOST}:${DOCKER_DIR}"

  # Ensure remote directory exists
  ssh -p "$DEPLOY_PORT" "$DEPLOY_HOST" "mkdir -p $DOCKER_DIR"

  if [ -n "$REMOTE_COMPOSE" ]; then
    # ── Use existing compose file on remote server ──
    info "Using remote compose file: $REMOTE_COMPOSE"
    local COMPOSE_DIR
    COMPOSE_DIR="$(dirname "$REMOTE_COMPOSE")"

    # Transfer download-center.env (NOT .env — avoid overwriting other services' vars)
    if [ -f "$SCRIPT_DIR/.env" ]; then
      info "Transferring download-center.env to $COMPOSE_DIR/ ..."
      ssh -p "$DEPLOY_PORT" "$DEPLOY_HOST" \
        "[ -f $COMPOSE_DIR/download-center.env ] && cp $COMPOSE_DIR/download-center.env $COMPOSE_DIR/download-center.env_bak || true" 2>/dev/null
      scp -P "$DEPLOY_PORT" "$SCRIPT_DIR/.env" "$DEPLOY_HOST:$COMPOSE_DIR/download-center.env"
    fi
  else
    # ── Transfer our compose file and env to remote ──
    info "Transferring configuration..."
    ssh -p "$DEPLOY_PORT" "$DEPLOY_HOST" "\
      [ -f $DOCKER_DIR/download-center.yml ] && cp $DOCKER_DIR/download-center.yml $DOCKER_DIR/download-center.yml_bak || true; \
      [ -f $DOCKER_DIR/download-center.env ] && cp $DOCKER_DIR/download-center.env $DOCKER_DIR/download-center.env_bak || true" 2>/dev/null
    scp -P "$DEPLOY_PORT" "$SCRIPT_DIR/download-center.yml" "$DEPLOY_HOST:$DOCKER_DIR/"
    [ -f "$SCRIPT_DIR/.env" ] && scp -P "$DEPLOY_PORT" "$SCRIPT_DIR/.env" "$DEPLOY_HOST:$DOCKER_DIR/download-center.env"
  fi

  info "Saving & compressing image..."
  docker save "$IMAGE_NAME" | gzip > "$ARCHIVE"
  echo "  Image size: $(du -h "$ARCHIVE" | cut -f1)"

  info "Transferring image to server..."
  scp -P "$DEPLOY_PORT" "$ARCHIVE" "$DEPLOY_HOST:$DOCKER_DIR/"

  info "Loading image & restarting container..."
  if [ -n "$REMOTE_COMPOSE" ]; then
    # Compose up using existing remote file
    local COMPOSE_FILE
    COMPOSE_FILE="$(basename "$REMOTE_COMPOSE")"
    ssh -p "$DEPLOY_PORT" "$DEPLOY_HOST" bash -s "$DOCKER_DIR" "$COMPOSE_DIR" "$COMPOSE_FILE" "$REMOTE_DOCKER" "$ARCHIVE" << 'REMOTE_DOCKER_SCRIPT'
      DOCKER_DIR="$1"; COMPOSE_DIR="$2"; COMPOSE_FILE="$3"; DOCKER="$4"; ARCHIVE="$5"
      cd "$DOCKER_DIR" && $DOCKER load < "$ARCHIVE"
      cd "$COMPOSE_DIR"
      ENV_FLAGS=""
      [ -f download-center.env ] && ENV_FLAGS="--env-file download-center.env"
      $DOCKER compose -f "$COMPOSE_FILE" $ENV_FLAGS up -d download-center
      $DOCKER image prune -f
      rm -f "$DOCKER_DIR/$ARCHIVE"
REMOTE_DOCKER_SCRIPT
  else
    # Compose up using our download-center.yml
    ssh -p "$DEPLOY_PORT" "$DEPLOY_HOST" "cd $DOCKER_DIR && $REMOTE_DOCKER load < $ARCHIVE && $REMOTE_DOCKER compose -f download-center.yml --env-file download-center.env up -d download-center && $REMOTE_DOCKER image prune -f && rm -f $ARCHIVE"
  fi

  rm -f "$ARCHIVE"

  local HOST_IP="${DEPLOY_HOST##*@}"
  echo ""
  ok "Deployed! Access: http://${HOST_IP}:3000"
}

# ─── Main ───

case "$MODE" in
  local)          deploy_local ;;
  local-docker)   deploy_local_docker ;;
  remote)         deploy_remote ;;
  remote-docker)  deploy_remote_docker ;;
  *)              usage ;;
esac
