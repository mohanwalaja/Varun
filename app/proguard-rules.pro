# Thirai keeps no reflective-critical paths (no Gson/Moshi model classes, no
# Kotlin reflection). R8 is disabled for now; this file documents the intended
# rules for when it is switched on.
-dontwarn org.checkerframework.**
-dontwarn com.google.errorprone.**
