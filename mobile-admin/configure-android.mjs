import fs from "node:fs";
import path from "node:path";

const manifestPath = path.join("android", "app", "src", "main", "AndroidManifest.xml");
const gradlePath = path.join("android", "app", "build.gradle");

// 1. Harden AndroidManifest.xml (no backups, HTTPS-only, minimal permissions)
if (fs.existsSync(manifestPath)) {
  let manifest = fs.readFileSync(manifestPath, "utf8");
  manifest = manifest.replace(
    'android:allowBackup="true"',
    'android:allowBackup="false"\n        android:usesCleartextTraffic="false"'
  );
  if (!manifest.includes("android.permission.ACCESS_NETWORK_STATE")) {
    manifest = manifest.replace(
      '<uses-permission android:name="android.permission.INTERNET" />',
      '<uses-permission android:name="android.permission.INTERNET" />\n    <uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />'
    );
  }
  fs.writeFileSync(manifestPath, manifest, "utf8");
  console.log("Hardened AndroidManifest.xml");
} else {
  throw new Error(`Missing ${manifestPath}`);
}

// 2. Add env-based release signing config & debuggable false
if (fs.existsSync(gradlePath)) {
  let gradle = fs.readFileSync(gradlePath, "utf8");
  if (!gradle.includes("ANDROID_KEYSTORE_FILE")) {
    const signingBlock = `    signingConfigs {
        release {
            def keystorePath = System.getenv("ANDROID_KEYSTORE_FILE")
            if (keystorePath && file(keystorePath).exists()) {
                storeFile file(keystorePath)
                storePassword System.getenv("ANDROID_KEYSTORE_PASSWORD")
                keyAlias System.getenv("ANDROID_KEY_ALIAS")
                keyPassword System.getenv("ANDROID_KEY_PASSWORD")
            }
        }
    }
    buildTypes {
        release {
            debuggable false
            minifyEnabled false
            proguardFiles getDefaultProguardFile('proguard-android.txt'), 'proguard-rules.pro'
            if (System.getenv("ANDROID_KEYSTORE_FILE") && file(System.getenv("ANDROID_KEYSTORE_FILE")).exists()) {
                signingConfig signingConfigs.release
            }
        }
    }`;
    gradle = gradle.replace(
      /buildTypes\s*\{\s*release\s*\{[\s\S]*?\}\s*\}/,
      signingBlock
    );
    fs.writeFileSync(gradlePath, gradle, "utf8");
    console.log("Configured release signing in build.gradle");
  }
} else {
  throw new Error(`Missing ${gradlePath}`);
}
