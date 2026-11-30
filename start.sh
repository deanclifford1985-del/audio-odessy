#!/usr/bin/env bash
# One repo, two Replit projects (same idea as Boomtown):
#   "Audio Odessy"        -> the game: web app + /api on port 5000
#   "Audio Odessy Mobile" -> Expo dev server for the iPhone app in mobile/
#                            (add the Replit Secret  AUDIO_ODESSY_MODE = mobile)
MODE="${AUDIO_ODESSY_MODE:-server}"
if [ "$MODE" = mobile ]; then
  cd mobile || exit 1
  [ -d node_modules/qrcode ] || npm ci --no-audit --no-fund
  export EXPO_PACKAGER_PROXY_URL="https://$REPLIT_DEV_DOMAIN" REACT_NATIVE_PACKAGER_HOSTNAME="$REPLIT_DEV_DOMAIN"
  npx expo start --port 8081 &
  PORT=5000 exec node preview.js   # the port the Replit web address points at
else
  [ -d node_modules ] || npm ci --no-audit --no-fund
  npm run build && npm run build:server && exec npm start
fi
