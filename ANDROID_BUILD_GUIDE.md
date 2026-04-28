# Budget Fast — Android APK Build Guide

## Prerequisites
1. **Android Studio** — Download from [developer.android.com/studio](https://developer.android.com/studio)
2. **Java JDK 17+** — Usually bundled with Android Studio

## Steps to Generate APK

### 1. Save to GitHub
Click "Save to GitHub" in Emergent, then clone to your computer:
```bash
git clone <your-repo-url>
cd <repo-name>/frontend
```

### 2. Install Dependencies
```bash
npm install
```

### 3. Build the Web App
```bash
REACT_APP_BACKEND_URL=https://budget-buddy-4934.emergent.host npm run build
```

### 4. Sync Capacitor
```bash
npx cap sync android
```

### 5. Open in Android Studio
```bash
npx cap open android
```
This opens the `android/` folder in Android Studio.

### 6. Generate Signed APK/AAB
1. In Android Studio: **Build → Generate Signed Bundle / APK**
2. Select **APK** (for testing) or **AAB** (for Google Play — recommended)
3. **Create new keystore** → save it somewhere safe (you need this for every update!)
   - Key alias: `budgetfast`
   - Validity: 25 years
4. Select **release** build variant
5. Click **Finish**

Your APK/AAB will be at:
```
android/app/build/outputs/apk/release/app-release.apk
```
or
```
android/app/build/outputs/bundle/release/app-release.aab
```

### 7. Upload to Google Play
1. Go to [play.google.com/console](https://play.google.com/console)
2. Create new app → Upload your AAB
3. Fill in store listing, screenshots, privacy policy
4. Submit for review (1-2 days)

## App Details
- **App ID:** com.budgetfast.app
- **App Name:** Budget Fast
- **Backend URL:** https://budget-buddy-4934.emergent.host

## Important Notes
- Keep your **keystore file safe** — losing it means you can't update the app
- Google Play prefers **AAB** format over APK
- The app connects to your deployed backend — make sure it stays running
