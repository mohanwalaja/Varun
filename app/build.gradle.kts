import java.util.Properties

plugins {
    alias(libs.plugins.android.application)
}

// ---------------------------------------------------------------------------
// Signing. A real release keystore is NEVER committed. CI (or you, locally)
// can inject one through keystore.properties; without it the release variant
// is left unsigned and the always-installable debug variant is still built.
// ---------------------------------------------------------------------------
val keystorePropsFile = rootProject.file("keystore.properties")
val keystoreProps = Properties().apply {
    if (keystorePropsFile.exists()) keystorePropsFile.inputStream().use { load(it) }
}
val hasReleaseSigning = keystoreProps.getProperty("storeFile")?.isNotBlank() == true

android {
    namespace = "dev.varun.thirai"
    compileSdk = 35

    defaultConfig {
        applicationId = "dev.varun.thirai"
        minSdk = 26
        targetSdk = 35
        versionCode = 1
        versionName = "1.0.0"
    }

    signingConfigs {
        if (hasReleaseSigning) {
            create("release") {
                storeFile = rootProject.file(keystoreProps.getProperty("storeFile"))
                storePassword = keystoreProps.getProperty("storePassword")
                keyAlias = keystoreProps.getProperty("keyAlias")
                keyPassword = keystoreProps.getProperty("keyPassword")
            }
        }
    }

    buildTypes {
        debug {
            applicationIdSuffix = ".debug"
            versionNameSuffix = "-debug"
            isMinifyEnabled = false
        }
        release {
            isMinifyEnabled = false
            isShrinkResources = false
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
            if (hasReleaseSigning) {
                signingConfig = signingConfigs.getByName("release")
            }
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    buildFeatures {
        buildConfig = true
    }

    packaging {
        resources {
            excludes += setOf(
                "/META-INF/{AL2.0,LGPL2.1}",
                "/META-INF/DEPENDENCIES",
                "META-INF/LICENSE.md",
                "META-INF/LICENSE-notice.md",
            )
        }
    }

    testOptions {
        unitTests.isReturnDefaultValues = true
    }

    lint {
        abortOnError = false
        warningsAsErrors = false
        checkReleaseBuilds = false
    }
}

dependencies {
    implementation(libs.androidx.core.ktx)
    implementation(libs.androidx.activity)
    implementation(libs.androidx.lifecycle.runtime.ktx)
    implementation(libs.kotlinx.coroutines.android)
    implementation(libs.guava.listenablefuture)
    implementation(libs.org.json)

    implementation(libs.media3.exoplayer)
    implementation(libs.media3.exoplayer.hls)
    implementation(libs.media3.exoplayer.dash)
    implementation(libs.media3.session)
    implementation(libs.media3.ui)
    implementation(libs.media3.datasource.okhttp)

    testImplementation(libs.junit)
    testImplementation(libs.org.json)
}

// --- Compile-failure mirror -------------------------------------------------
// GitHub Actions' log/artifact endpoints redirect to a storage host that is
// blocked on some networks. The Job Summary API (checks API) is reachable, so
// the workflow copies the Gradle error lines into an annotation through this
// file. Local builds never touch it.
tasks.register<Exec>("ciCompileCheck") {
    group = "verification"
    description = "Compiles release Kotlin and mirrors errors into build/ci-errors.txt"
    commandLine(
        File(rootDir, "gradlew").absolutePath,
        "--no-daemon", "--console=plain", ":app:compileDebugKotlin",
    )
    isIgnoreExitValue = true
    standardOutput = java.io.ByteArrayOutputStream()
    errorOutput = standardOutput
    doLast {
        val text = standardOutput.toString()
        val lines = text.lines().filter {
            it.startsWith("e: ") || it.contains("error:") || it.contains("Unresolved reference")
        }
        File(layout.buildDirectory.get().asFile, "ci-errors.txt").writeText(
            if (lines.isEmpty()) text.takeLast(4000) else lines.joinToString("\n"),
        )
    }
}
