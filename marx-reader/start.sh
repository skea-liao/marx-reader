#!/bin/bash

BASE_DIR="$(cd "$(dirname "$0")" && pwd)"

# Start backend server
cd "$BASE_DIR/server" && node index.js &
BACKEND_PID=$!
echo "Backend started (PID: $BACKEND_PID)"

# Start frontend dev server
cd "$BASE_DIR" && npx vite --host 0.0.0.0

# Cleanup on exit
trap "kill $BACKEND_PID 2>/dev/null" EXIT
