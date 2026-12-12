# MoonNight.anime — Android

Native Android companion app for Anime Night, built with Kotlin and Jetpack Compose.

## Current foundation

- Dedicated MoonNight dark visual identity (midnight surfaces, lunar purple and blue accents).
- Native bottom navigation for Discover, Search, My List, Community and Profile.
- Discover screen with a featured spotlight, trending anime cards and genre chips.
- Live trending catalogue request directly to AniList GraphQL, matching the website's direct-browser Discovery architecture.
- Separate Android application module; it does not change the website's deployment or runtime.

## Build

Requirements: JDK 17 and Android SDK Platform 35.

From this directory:

```bash
gradle assembleDebug
```

The debug APK is written to `app/build/outputs/apk/debug/app-debug.apk`.

## Current limitations

This is the first native UI foundation, not a feature-complete mobile client yet. Search, authentication, watchlist, community, profile, push notifications, offline caching and full anime detail screens are planned for subsequent stages. The current non-Discovery tabs are design placeholders. AniList availability depends on the device's network and AniList service availability.

Package: `anime.moonnight.app`
Version: `0.1.0`
