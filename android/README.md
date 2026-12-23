# EpochLex Android — first test build

EpochLex uses the existing mobile/PWA interface and canonical source-controlled datasets rather than creating a new dictionary or a separate backend. The Android app bundles a copy of the repository's published web assets at build time and runs them in a restricted WebView. No network permission is needed for reading the bundled dictionary. Public source links open in the user's browser; online resources including external references and PDFs need connectivity. Word of the Day shares its public canonical URL. Pronunciation uses the Android text-to-speech engine and requires an installed English voice; offline speech depends on the voice.

## Build and install

- JDK 17, Android SDK 35, Android Build Tools 35.0.0, Gradle 8.11.1.
- From the repository root: `gradle -p android :app:assembleDebug`.
- The signed **test** APK is produced at `android/app/build/outputs/apk/debug/app-debug.apk`.
- Install with `adb install -r android/app/build/outputs/apk/debug/app-debug.apk` or use the Android package installer.
- The Android APK workflow builds and uploads an installable test artifact for review. Download and extract its ZIP from the workflow run.

The initial package ID is `org.justathoughtblog.epochlex`, current test version 0.1.4. The bundled corpus is the build-time snapshot, not an automatically updated live feed. Rebuild from a newer commit to update the corpus. A stable release signing key, release versioning, update mechanism and Google Play distribution are separate decisions; CI debug signatures may differ between runs, so a later debug APK can require uninstalling the previous one.

## 0.1.1 device-feedback refinement

- Native window insets are consumed after the root applies them, so the WebView does not reserve the same Android system-bar spacing again.
- Android-only layout overrides keep the header and bottom navigation compact and tighten Browse and Categories introductory spacing. The existing website/PWA styling is unchanged.
- Recheck system navigation, display cutouts, search keyboard behavior, scrolling, More sheet, and both themes on a physical device.

## 0.1.2 first-launch guide

- First launch (including the first launch after upgrading from a version without onboarding) displays a terms-of-use notice reflecting the existing content and software licenses. Acknowledge to continue or exit the app.
- The optional five-step guide covers Browse, search, category filters, the full entry and pronunciation, Word of the Day, sharing, navigation and theme. The speaker plays pronunciation, not the full definition.
- The header question-mark button reopens the guide or terms. About and More retain their previous organization.
- Acknowledgement and completion/skip are stored separately on-device using versioned localStorage keys. Clearing application data resets them. Acknowledgement does not alter the source licenses.
- Device checks: first launch, exit without acknowledgement, accept, next/back/skip/done, reopen guide and terms, relaunch, rotate, check both themes and Android back. Verify with a screen reader and larger Android font settings. Terms copy remains subject to maintainer review.

## 0.1.3 contextual walkthrough

- Replaces the static tutorial cards with a real-screen spotlight and anchored callout. The tour advances across Browse, a live dictionary entry, Categories, Word, About and the existing More sheet, pointing to real controls.
- The highlighted navigation targets and the callout's primary action advance the same tour. Pronunciation, sharing and theme can be tried explicitly; other controls are explained without changing the underlying dictionary state. The final step returns to Browse.
- Progress survives page transitions and app interruption via a versioned localStorage record. Existing terms acknowledgement is preserved; the new tour is offered once, including to users of 0.1.2. Skip and completion clear progress.
- On device: check spotlight alignment, arrows, scrolling to entries, forward/back across pages, skip/replay, rotation, themes, optional native sharing/pronunciation and returning to Browse. Verify no underlying About/More reorganization.

## 0.1.4 shorter contextual walkthrough

- Condenses the 20-stop walkthrough to eight stops: search, category filters, A–Z, a complete entry, Categories, Word of the Day, About/More, and theme/help.
- Retains the existing spotlight/callout positioning, real page transitions, optional pronunciation/sharing/theme actions, Back, Skip and replay. The final action returns to Browse.
- The revised tour is offered once on upgrade, with the existing terms acknowledgement untouched. Old tour progress is cleared because the stop numbering changed.

## Human acceptance checklist

- Install and launch without a network connection; verify Browse, search, all category filters, A–Z and list/grid.
- Open several dedicated term pages, provenance, related terms, aliases and source links.
- Verify Word of the Day, its history and native sharing with the public URL.
- Verify pronunciation for ordinary terms, acronyms and the EpochLex name with Android TTS installed.
- Check light/dark theme and persisted preferences, landscape, tablet and keyboard layouts.
- Verify the More sheet, Android back, app backgrounding and returning to the app.
- Verify external links open outside the embedded reader; no browser installation prompt or service-worker caching is needed.
- Verify APK install and launch on at least one supported physical Android device before labeling it production-ready.
