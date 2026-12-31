plugins { id("com.android.application") }

android {
    namespace = "app.dailyfour"
    compileSdk = 36
    defaultConfig {
        // The first name of the app. It stays, or updates would install as a second app.
        applicationId = "app.dailyfour"
        // Android 12 is the first version whose widgets accept a list of prepared rows.
        minSdk = 31
        targetSdk = 36
        versionCode = 6
        versionName = "1.5"
    }
    buildTypes {
        release {
            // For installing on one's own phone. A store release needs its own key.
            signingConfig = signingConfigs.getByName("debug")
        }
    }
}

dependencies {
    implementation("androidx.webkit:webkit:1.14.0")
    testImplementation("junit:junit:4.13.2")
    testImplementation("org.json:json:20250517")
}
