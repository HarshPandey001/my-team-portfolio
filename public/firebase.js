// Firebase bootstrap shared by the public and admin experiences.
// Replace the placeholder values below with your Firebase project's web config.
(function bootstrapFirebase() {
  const fallbackConfig = {
    apiKey: "AIzaSyAg88q0CLGLb5p7mLAgq2I3TelfODTHa2g",
    authDomain: "my-ai-team-app.firebaseapp.com",
    projectId: "my-ai-team-app",
    storageBucket: "my-ai-team-app.firebasestorage.app",
    messagingSenderId: "326783484842",
    appId: "1:326783484842:web:f4889e8e5b8ef0f85661d3",
    measurementId: "G-WHCRCLWQKR",
  };

  const config = window.FIREBASE_CONFIG || fallbackConfig;
  const hasPlaceholderConfig =
    !config ||
    !config.apiKey ||
    String(config.apiKey).includes("YOUR_") ||
    String(config.projectId || "").includes("YOUR_");

  if (!window.firebase) {
    throw new Error("Firebase SDK failed to load.");
  }

  if (!firebase.apps.length) {
    firebase.initializeApp(config);
  }

  window.appFirebase = {
    firebase,
    auth: firebase.auth(),
    db: firebase.firestore(),
    storage: firebase.storage(),
    hasPlaceholderConfig,
  };

  window.cloudinaryConfig = window.CLOUDINARY_CONFIG || {
    cloudName: "dl2pct1rb",
    uploadPreset: "team_app_upload",
  };
})();
