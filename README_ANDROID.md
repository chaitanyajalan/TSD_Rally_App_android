# Building the TSD Rally App for Android

This project uses [Capacitor](https://capacitorjs.com/) to convert the React web app into a native Android app.

## Prerequisites
1. **Node.js** installed.
2. **Android Studio** installed (for building the APK).

## Setup
First, verify you have installed the native dependencies (if you haven't already):
```bash
npm install @capacitor/core @capacitor/cli @capacitor/android @capacitor/geolocation @capacitor-community/keep-awake
```

Initialize the Capacitor project (if skipped previously):
```bash
npx cap init TsdRallyApp com.tsdrally.app --web-dir=dist
npx cap add android
```

## Building

1. **Build the Web App**:
   Convert the React code to static HTML/JS/CSS.
   ```bash
   npm run build
   ```

2. **Sync with Capacitor**:
   Copy the build assets to the Android project.
   ```bash
   npx cap sync
   ```

3. **Open in Android Studio**:
   ```bash
   npx cap open android
   ```
   
   **Android Studio Configuration Steps:**
   1. **Wait for Gradle Sync**: 
      - When Android Studio opens, you will see a progress bar at the bottom right saying "Gradle Build" or "Indexing". **Wait for this to finish completely**. It may take a few minutes the first time to download dependencies.
   
   2. **Enable Phone for Development** (If using physical device):
      - On your phone, go to **Settings > About Phone**.
      - Tap **Build Number** 7 times to enable Developer Options.
      - Go to **Settings > System > Developer Options**.
      - Enable **USB Debugging**.
      - Connect your phone to your PC via USB.
      - Accept the "Allow USB Debugging" prompt on your phone screen.
   
   3. **Select Device**:
      - In the top toolbar of Android Studio, you should see a dropdown menu.
      - It might say "No Devices" initially. Click it and select your connected phone (e.g., "Samsung SM-G991").
      - If you don't have a phone, open **Device Manager** (icon with a phone and android head) and create a Virtual Device (Emulator).

   4. **Run the App**:
      - Click the green **Play (Run)** icon in the top toolbar (or press Shift+F10).
      - The app will build, install, and launch on your device.

## Permissions
When the app launches, it will request:
*   **Location**: Allow "While using the app" or "Always" for the odometer to work.

## Troubleshooting
*   **"npm not found"**: Ensure you have Node.js installed and added to your PATH.
*   **GPS not working**: Ensure your device has GPS enabled and you are testing outdoors or with an emulator triggering location updates.
