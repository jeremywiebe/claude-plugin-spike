#!/bin/sh
# Starts the Perseus MCP server on a pinned Node release, downloading that
# release into the plugin's data folder on first run. Claude Code supplies no
# Node to plugin MCP servers, so the plugin brings its own.
#
# Usage: launch.sh <plugin-data-dir>
#
# stdout is the MCP protocol stream: everything else goes to stderr.
# Timings go to <plugin-data-dir>/launch.log (spike instrumentation).
set -eu

NODE_VERSION="v22.12.0"

PLUGIN_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
DATA_DIR="${1:?usage: launch.sh <plugin-data-dir>}"
PLUGIN_VERSION="$(sed -n 's/.*"version": *"\([^"]*\)".*/\1/p' \
    "$PLUGIN_ROOT/.claude-plugin/plugin.json")"

mkdir -p "$DATA_DIR"
LOG="$DATA_DIR/launch.log"

# macOS `date` has no milliseconds; perl ships with macOS.
now_ms() {
    perl -MTime::HiRes=time -e 'printf "%d", time() * 1000'
}

log() {
    printf '%s %s\n' "$(now_ms)" "$*" >>"$LOG"
}

START_MS="$(now_ms)"
log "launch started (pid $$, plugin ${PLUGIN_VERSION:-unknown}, entrypoint ${CLAUDE_CODE_ENTRYPOINT:-unknown})"
log "plugin root: $PLUGIN_ROOT"
log "node on PATH: $(command -v node || echo none)"
log "PATH: $PATH"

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

if [ -x "$NODE" ]; then
    log "download skipped: $NODE_VERSION-$PLATFORM already present"
else
    DOWNLOAD_START_MS="$(now_ms)"
    log "download started: $NODE_VERSION-$PLATFORM"
    echo "perseus: downloading Node $NODE_VERSION ($PLATFORM)" >&2
    mkdir -p "$DATA_DIR/node"
    TMP="$(mktemp -d "$DATA_DIR/node/download.XXXXXX")"
    trap 'rm -rf "$TMP"' EXIT
    TARBALL="node-$NODE_VERSION-$PLATFORM.tar.gz"

    curl -fsSL "https://nodejs.org/dist/$NODE_VERSION/$TARBALL" \
        -o "$TMP/$TARBALL" || { log "download failed: curl exit $?"; exit 1; }
    (cd "$TMP" && echo "$SHA256  $TARBALL" | shasum -a 256 -c - >&2) ||
        { log "sha256 check failed: $TARBALL"; exit 1; }
    log "sha256 verified: $TARBALL"
    tar -xzf "$TMP/$TARBALL" -C "$TMP"

    # Move into place in one step so a half-finished download is never used.
    # Another session may have finished first; then its copy is used.
    mv "$TMP/node-$NODE_VERSION-$PLATFORM" "$NODE_DIR" 2>/dev/null ||
        [ -x "$NODE" ]
    rm -rf "$TMP"
    log "download finished in $(($(now_ms) - DOWNLOAD_START_MS)) ms"
fi

log "exec $NODE ($(($(now_ms) - START_MS)) ms after launch)"
PERSEUS_LAUNCH_LOG="$LOG" PERSEUS_LAUNCH_START_MS="$START_MS" \
    exec "$NODE" "$PLUGIN_ROOT/server/index.js"
