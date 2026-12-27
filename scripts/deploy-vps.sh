#!/usr/bin/env bash
set -e

echo "========================================================"
echo "  FlixOn 24/7 Production Deployment"
echo "========================================================"
free -m || true

# Safe process cleanup (only targets node/ffmpeg/ffprobe/next-server processes)
stop_worker_procs() {
  TARGET="$1"
  ps -eo pid=,args= | while read -r PID ARGS; do
    [ "$PID" = "$$" ] && continue
    [ "$PID" = "$PPID" ] && continue
    case "$ARGS" in
      /usr/bin/node*|node\ *|*/node\ *|/usr/bin/ffmpeg*|ffmpeg\ *|/usr/bin/ffprobe*|ffprobe\ *|next-server*)
        case "$ARGS" in
          *"$TARGET"*)
            echo "Stopping stray process ($PID): $ARGS"
            kill -KILL "$PID" 2>/dev/null || true
            ;;
        esac
        ;;
    esac
  done || true
}

echo "🛑 Pausing compressor & clearing build RAM..."
pm2 delete flixon-compressor > /dev/null 2>&1 || true
if [ -f "/var/www/flixon/temp/compressor.pid" ]; then
  CPID=$(cat /var/www/flixon/temp/compressor.pid 2>/dev/null || true)
  if [ -n "$CPID" ] && [ "$CPID" != "$$" ]; then
    kill -KILL "$CPID" 2>/dev/null || true
  fi
fi
stop_worker_procs "compressor.js"
stop_worker_procs "/var/www/flixon/temp/"
rm -f /var/www/flixon/temp/compressor.pid

# Resolve symlink if any
if [ -L "/var/www/flixon" ]; then
  TARGET=$(readlink -f /var/www/flixon)
  echo "Resolving symlink /var/www/flixon -> $TARGET"
  rm -f /var/www/flixon
  mv "$TARGET" /var/www/flixon 2>/dev/null || true
fi

mkdir -p /var/www/flixon/temp
cd /var/www/flixon

# Ensure backup of .env.local
if [ -f "/var/www/flixon/.env.local" ]; then
  cp /var/www/flixon/.env.local /var/www/.env.local.backup
elif [ -f "/var/www/.env.local.backup" ]; then
  cp /var/www/.env.local.backup /var/www/flixon/.env.local
fi

echo "📋 Recording deployment metadata (Uganda EAT)..."
node scripts/generate-deployment-info.js || true

echo "📦 Installing dependencies..."
NODE_OPTIONS="--max-old-space-size=1024" npm install --no-audit --no-fund --production=false

echo "🔨 Building Next.js (memory-safe webpack mode)..."
pm2 delete flixon > /dev/null 2>&1 || true
stop_worker_procs "next-server"
fuser -k 3000/tcp > /dev/null 2>&1 || true
sleep 1
NODE_OPTIONS="--max-old-space-size=1280" npx next build --webpack

echo "♻️  Starting Next.js Server on PM2..."
pm2 start npm --name "flixon" --cwd /var/www/flixon -- start

echo "🗜 Ensuring FFmpeg is installed on VPS..."
(command -v ffmpeg > /dev/null 2>&1 && command -v ffprobe > /dev/null 2>&1) || (apt-get update -qq && apt-get install -y -qq ffmpeg || true)

echo "⚡ Starting 24/7 Squeeze Background Compressor Engine on PM2..."
pm2 delete flixon-compressor > /dev/null 2>&1 || true
pm2 start scripts/compressor.js --name "flixon-compressor" --cwd /var/www/flixon --time

pm2 save
sleep 6

echo "🩺 Checking PM2 status & live health..."
pm2 status

COMP_STATUS=$(pm2 jlist | sed -n '/^\[/,$p' | node -e "const d=JSON.parse(require('fs').readFileSync(0,'utf8')); const p=d.find(x=>x.name==='flixon-compressor'); console.log(p?.pm2_env?.status||'missing')" 2>/dev/null || echo "missing")
echo "Compressor PM2 status: $COMP_STATUS"
if [ "$COMP_STATUS" != "online" ]; then
  echo "❌ flixon-compressor is not online! Logs:"
  pm2 logs flixon-compressor --lines 40 --nostream || true
  exit 1
fi

WEB_OK=0
for i in 1 2 3 4 5 6; do
  if curl -sf http://127.0.0.1:3000/api/deployment > /dev/null; then
    WEB_OK=1
    break
  fi
  sleep 2
done
if [ "$WEB_OK" -ne 1 ]; then
  echo "❌ Next.js server did not respond on port 3000! Logs:"
  pm2 logs flixon --lines 40 --nostream || true
  exit 1
fi

echo ""
echo "🎉 FlixOn deployment completed! Squeeze Engine is running 24/7 on the VPS."
