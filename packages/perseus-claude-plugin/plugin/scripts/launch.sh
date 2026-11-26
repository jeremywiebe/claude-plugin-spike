#!/bin/sh
# Starts the Perseus MCP server on a pinned Node release, downloading that
# release into the plugin's data folder on first run. Claude Code supplies no
# Node to plugin MCP servers, so the plugin brings its own.
#
# Usage: launch.sh <plugin-data-dir>
#
# stdout is the MCP protocol stream: everything else goes to stderr.
set -eu

NODE_VERSION="v22.12.0"

PLUGIN_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
DATA_DIR="${1:?usage: launch.sh <plugin-data-dir>}"

case "$(uname -s)-$(uname -m)" in
    Darwin-arm64)
        PLATFORM="darwin-arm64"
        SHA256="293dcc6c2408da21562d135b0412525e381bb6fe150d688edb58fe850d0f3e13"
        ;;
    Darwin-x86_64)
        PLATFORM="darwin-x64"
        SHA256="52bc25dd026db7247c3c00439afdb83e95087248267f02d6c1a7250d1f896173"
        ;;
    *)
        echo "perseus: unsupported platform $(uname -s)-$(uname -m)" >&2
        exit 1
        ;;
esac

NODE_DIR="$DATA_DIR/node/$NODE_VERSION-$PLATFORM"
NODE="$NODE_DIR/bin/node"

if [ ! -x "$NODE" ]; then
    echo "perseus: downloading Node $NODE_VERSION ($PLATFORM)" >&2
    mkdir -p "$DATA_DIR/node"
    TMP="$(mktemp -d "$DATA_DIR/node/download.XXXXXX")"
    trap 'rm -rf "$TMP"' EXIT
    TARBALL="node-$NODE_VERSION-$PLATFORM.tar.gz"

    curl -fsSL "https://nodejs.org/dist/$NODE_VERSION/$TARBALL" \
        -o "$TMP/$TARBALL"
    (cd "$TMP" && echo "$SHA256  $TARBALL" | shasum -a 256 -c - >&2)
    tar -xzf "$TMP/$TARBALL" -C "$TMP"

    # Move into place in one step so a half-finished download is never used.
    # Another session may have finished first; then its copy is used.
    mv "$TMP/node-$NODE_VERSION-$PLATFORM" "$NODE_DIR" 2>/dev/null ||
        [ -x "$NODE" ]
    rm -rf "$TMP"
fi

exec "$NODE" "$PLUGIN_ROOT/server/index.js"
