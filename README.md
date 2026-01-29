# TSD Rally App

This is a Progressive Web App (PWA) for TSD Rally navigation.

## Prerequisites
- [Node.js](https://nodejs.org/) (Version 18 or higher)

## Setup Instructions

1. **Install Dependencies**
   Open your terminal in this folder (`tsd_rally_app`) and run:
   ```bash
   npm install
   ```

2. **Start the App**
   Run the development server:
   ```bash
   npm run dev
   ```
   
   It will show a URL (e.g., `http://localhost:5173`). Open that in your browser.

3. **Install on Android**
   - Open the URL in Chrome on Android.
   - Tap the **Menu (⋮)** -> **Add to Home Screen**.
   - Launch it from the home screen for full-screen mode.

## Features
- **Speed Chart**: Enter your route instructions (Speed in km/h or Time in seconds).
- **GPS Odometer**: Tracks distance automatically.
- **Rally Computer**: Shows Ideal Time vs Actual Time deviations.
- **Time Controls**: Manage leg resets and dead time.

## Troubleshooting
- **GPS not updating**: Ensure "Location" permissions are enabled for the browser.
- **Map/Chart issues**: Check console for errors (F12).
