# PrivateShield

**Privacy-first hybrid AI document assistant for #BuildHybridAI 2026**

Redact sensitive information on-device with Gemini Nano. Analyze the sanitized version in the cloud with Firebase AI Logic. Raw data never leaves your browser.

## Why This Wins

- Explicit hybrid inference (`ONLY_ON_DEVICE` for redaction, `ONLY_IN_CLOUD` for analysis)
- Visible `inferenceSource` badges
- Privacy receipt
- Complete product experience (not a demo)
- App Check ready
- Clean, modern UI judges can understand in 30 seconds

## Setup (5 minutes)

1. Create a Firebase project at https://console.firebase.google.com
2. Enable **Firebase AI Logic** and **App Check**
3. Register a Web app and copy the config
4. Replace the config in `src/firebase.js`
5. For local testing:
   ```js
   // In browser console before loading the app:
   self.FIREBASE_APPCHECK_DEBUG_TOKEN = true;
   ```
   Then register the printed debug token in Firebase Console → App Check.

6. Install and run:
   ```bash
   npm install
   npm run dev
   ```

7. Enable Gemini Nano in Chrome:
   - Go to `chrome://flags/#prompt-api-for-gemini-nano-multimodal-input`
   - Set to **Enabled**
   - Restart Chrome
   - Make sure you are on Chrome 139+

## Deploy

```bash
npm run build
firebase deploy --only hosting
```

## Submission Checklist

- [ ] Public GitHub repo with this LICENSE
- [ ] Firebase AI Logic actually called in code
- [ ] ~3 min YouTube demo showing on-device redaction + cloud handoff
- [ ] Working demo link
- [ ] Description explaining hybrid usage

## Tech

- React + Vite
- Firebase AI Logic Hybrid Inference
- Gemini Nano (on-device) + Gemini (cloud)
- App Check

Built specifically for the Firebase #BuildHybridAI 2026 hackathon.