// src/firebase.js
import { initializeApp } from "firebase/app";
import { getAI, getGenerativeModel, GoogleAIBackend, InferenceMode } from "firebase/ai";
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from "firebase/app-check";

// TODO: Replace with your Firebase config from Firebase Console
const firebaseConfig = {
  apiKey: "YOUR_API_KEY",
  authDomain: "YOUR_PROJECT.firebaseapp.com",
  projectId: "YOUR_PROJECT_ID",
  storageBucket: "YOUR_PROJECT.appspot.com",
  messagingSenderId: "YOUR_SENDER_ID",
  appId: "YOUR_APP_ID"
};

const app = initializeApp(firebaseConfig);

// App Check — required for Firebase AI Logic
// For production use reCAPTCHA Enterprise. For local testing, use debug token.
if (typeof window !== "undefined") {
  // Uncomment and set your reCAPTCHA site key for production
  // initializeAppCheck(app, {
  //   provider: new ReCaptchaEnterpriseProvider("YOUR_RECAPTCHA_SITE_KEY"),
  //   isTokenAutoRefreshEnabled: true
  // });

  // For local development, set self.FIREBASE_APPCHECK_DEBUG_TOKEN = true in console
  // and register the debug token in Firebase Console → App Check
}

export const ai = getAI(app, { backend: new GoogleAIBackend() });

// On-device only model for redaction / sensitive first pass
export const onDeviceModel = getGenerativeModel(ai, {
  mode: InferenceMode.ONLY_ON_DEVICE,
});

// Cloud model for deep analysis of sanitized content only
export const cloudModel = getGenerativeModel(ai, {
  mode: InferenceMode.ONLY_IN_CLOUD,
  inCloudParams: { model: "gemini-2.5-flash" }
});

// Hybrid prefer on-device (for gist / quick tasks)
export const hybridModel = getGenerativeModel(ai, {
  mode: InferenceMode.PREFER_ON_DEVICE,
});