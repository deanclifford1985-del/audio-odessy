# Audio Odessy Mobile (iOS / Android)

A native Expo shell for **Audio Odessy**, built like Boomtown's. It loads the live game from your deployed site,
so every update pushed to GitHub reaches TestFlight and App Store players without a new submission.
Phone, iPad and browser players all share the same stories and the same server.

- Game URL: `expo.extra.gameUrl` in `app.json`. Set this to your deployed game first, e.g.
  `https://<your-site>.netlify.app` or `https://<your-repl>.replit.app`.
- Bundle ID: `com.legacydefinedgaming.audioodessy`
- The web game can trigger native haptics: `window.AUDIO_ODESSY_NATIVE?.haptic('light'|'medium'|'heavy'|'success'|'error')`

## Run on Replit
In the **Audio Odessy Mobile** Replit project, add the Secret `AUDIO_ODESSY_MODE = mobile` and press **Run**.
The preview page shows the game at phone size and a QR code; scan it with **Expo Go** on your iPhone.

## Ship to TestFlight / the App Store
Uses your existing Apple Developer and Expo accounts.
```
cd mobile
npx eas-cli@latest login
npx eas-cli@latest build --platform ios --profile production
npx eas-cli@latest submit --platform ios
```
Native changes (icon, name, plugins) need a new build. Game changes only need a push to GitHub, because the app loads the game live.
