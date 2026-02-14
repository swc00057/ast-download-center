#!/bin/sh
set -e

DATA_DIR="${DATA_DIR:-/data}"

# Ensure data directories exist
mkdir -p "$DATA_DIR" "$DATA_DIR/activity" "$DATA_DIR/trash-files"

echo "Starting Next.js server on port ${PORT:-3000}..."
node server.js &
NODE_PID=$!

# Start Cloudflare tunnel if enabled
TUNNEL_PID=""
if [ "${ENABLE_TUNNEL}" = "true" ]; then
  TUNNEL_LOG="$DATA_DIR/cloudflared.log"
  echo "Starting Cloudflare tunnel..."
  cloudflared tunnel --url "http://localhost:${PORT:-3000}" --protocol http2 > "$TUNNEL_LOG" 2>&1 &
  TUNNEL_PID=$!
fi

# Graceful shutdown handler
shutdown() {
  echo "Shutting down..."
  [ -n "$TUNNEL_PID" ] && kill "$TUNNEL_PID" 2>/dev/null
  kill "$NODE_PID" 2>/dev/null
  wait "$NODE_PID" 2>/dev/null
  exit 0
}

trap shutdown SIGTERM SIGINT

# Wait for any process to exit — if one dies, bring everything down
wait -n "$NODE_PID" ${TUNNEL_PID:+"$TUNNEL_PID"} 2>/dev/null
EXIT_CODE=$?
echo "Process exited with code $EXIT_CODE, shutting down..."
shutdown
