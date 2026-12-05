// Root build script. Plugin versions live in gradle/libs.versions.toml so the
// whole project upgrades from one file.
plugins {
    alias(libs.plugins.android.application) apply false
}
