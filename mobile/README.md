# KiranaMitra — Android & iOS Mobile Apps (Capacitor)

This folder wraps your live HTTPS production app (`https://kiranamitra-omega.vercel.app`) into **real native Android and iOS projects** using **Capacitor 7**, with:
- Native **Camera permission** for barcode scanning (`html5-qrcode`)
- Native **Indian UPI app intents** (`upi://pay`, GPay, PhonePe, Paytm, BHIM)
- Native **WhatsApp (`wa.me`)** & **Phone call (`tel:`)** intent handling
- **Android 13+ Notification** & **Vibration** permissions for live order alerts
- **Teal `#0f766e` Status Bar & Splash Screen**
- Branded **Offline Retry Fallback** screen (English + Kannada)
- **Zero duplicated business logic:** any update you push to Vercel automatically updates inside every installed Android & iOS app!

---

## Option A — Get Android `.apk` Right Now (Zero Installs Needed!)

1. Push this repo to GitHub (`git add . && git commit -m "Add Android & iOS Capacitor apps" && git push`).
2. Open your repo on GitHub → click the **Actions** tab.
3. Click **`Build Android APK`** → click **Run workflow** (it also runs automatically on every push to `mobile/**`).
4. Wait ~2 minutes → open the finished run → under **Artifacts**, download **`KiranaMitra-Android-APK`**.
5. Unzip → send `app-debug.apk` to any Android phone → install!

---

## Option B — Build Signed Play Store `.aab` Locally (Android Studio)

1. Install **Android Studio** (includes **Java 21** + Android SDK).
2. Inside `e:\hoiliday_ideas\grocery\mobile`:
   ```bat
   npm install
   npx cap sync android
   npx cap open android
   ```
3. In Android Studio: **Build → Generate Signed App Bundle / APK → Android App Bundle (`.aab`)**.
4. Create & **safely back up your upload keystore** (`.jks`).
5. Upload the `.aab` to **Google Play Console** (`appId: in.kiranamitra.app`).

---

## Option C — iOS App (iPhone / App Store / TestFlight)

> Apple requires **macOS + Xcode** and an **Apple Developer Program** account ($99/year) to sign and publish to TestFlight / App Store.

1. **Automated check on GitHub Actions:** Go to **Actions → `Build iOS App` → Run workflow** to verify the iOS project compiles cleanly on `macos-latest`.
2. **To publish to iPhone / App Store:**
   - Open `mobile/ios/App/App.xcworkspace` in **Xcode** on a Mac (or use **Codemagic** cloud CI/CD connected to this repo).
   - Under **Signing & Capabilities**, select your Apple Developer Team and Bundle ID **`in.kiranamitra.app`**.
   - Click **Product → Archive → Distribute App → App Store Connect / TestFlight**.

---

## App Icons & Splash Screens (Recommended Before Store Upload)
Replace the default Capacitor icons with your KiranaMitra icon using `@capacitor/assets`:
```bat
npm install -D @capacitor/assets
npx capacitor-assets generate --iconBackgroundColor '#0f766e' --splashBackgroundColor '#0f766e'
```
(Place a 1024×1024 PNG at `mobile/resources/icon.png` first.)

---

## Important Note for Play Store & App Store Review
Both Google Play and Apple App Store check that apps provide real native value and clear permissions/privacy policies. Before public store submission:
- Add a public Privacy Policy URL (covering camera barcode scanning, customer name/phone, and order history).
- Keep your production URL (`https://kiranamitra-omega.vercel.app`) accessible with **Vercel Deployment Protection OFF**.
- Test UPI deep links (`upi://pay`), camera barcode scan, and offline retry on a real phone.


---

## Hardened Signed Release APK & Play Store AAB (₹0 via GitHub Secrets)

The Android manifest already enforces:
- `android:allowBackup="false"` (prevents Android Auto Backup / `adb backup` of session data)
- `android:usesCleartextTraffic="false"` (HTTPS-only at OS level)
- `debuggable false` on release builds

To make **`Build Android App`** output a **signed `app-release.apk`** (and Play Store-ready **`app-release.aab`**) with zero Android Studio install:

1. Generate your private signing keystore once in **CMD** (store it safely in Google Drive/USB — **never commit it to GitHub**):
   ```bat
   keytool -genkey -v -keystore kiranamitra-release.jks -keyalg RSA -keysize 2048 -validity 10000 -alias kiranamitra
   ```
2. Convert the keystore to base64 in **CMD**:
   ```bat
   certutil -encode kiranamitra-release.jks keystore.b64
   ```
   Open `keystore.b64`, copy only the base64 lines between `-----BEGIN CERTIFICATE-----` and `-----END CERTIFICATE-----` (remove line breaks if you like — `base64 --decode` handles multi-line too).
3. Go to **GitHub Repo → Settings → Secrets and variables → Actions → New repository secret** and add these 4 secrets:
   - `ANDROID_KEYSTORE_BASE64` — contents of `keystore.b64`
   - `ANDROID_KEYSTORE_PASSWORD` — keystore password you picked
   - `ANDROID_KEY_ALIAS` — `kiranamitra`
   - `ANDROID_KEY_PASSWORD` — key password (usually same as keystore password)
4. Push or run **Actions → `Build Android App` → Run workflow**.
   You'll get two downloadable artifacts:
   - **`KiranaMitra-Android-Release-APK`** (`app-release.apk` — safe to share directly, `debuggable=false`, signed with your own key!)
   - **`KiranaMitra-Android-PlayStore-AAB`** (`app-release.aab` — ready whenever you decide to publish on Play Store!)
   *(Delete local `keystore.b64` afterwards; keep `kiranamitra-release.jks` backed up safely.)*
