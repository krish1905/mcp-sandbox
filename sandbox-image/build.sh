#!/bin/bash
# Build the MCP Sandbox Docker image

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
IMAGE_NAME="${1:-mcp-sandbox:latest}"

echo "Building MCP Sandbox Docker image: $IMAGE_NAME"
echo "=============================================="

cd "$SCRIPT_DIR"

# Build the image
docker build -t "$IMAGE_NAME" .

echo ""
echo "Build complete!"
echo "Image: $IMAGE_NAME"
echo ""
echo "To test the image:"
echo "  docker run --rm -it $IMAGE_NAME bash"
echo ""
echo "To verify Xvfb:"
echo "  docker run --rm $IMAGE_NAME xdpyinfo -display :99"


