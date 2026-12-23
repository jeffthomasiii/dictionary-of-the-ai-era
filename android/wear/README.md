# EpochLex for Wear OS • preview

Independent Gradle root while the Android phone app is under review in PR #140.
Run from android/wear with Node 20+, JDK 17, Gradle 8.11.1 and Android SDK 35.

    gradle testDebugUnitTest assembleDebug

The build reads the canonical terms, speech overrides, daily settings and launcher icon
from the repository. Lookup is local. Voice input invokes the system recognizer, which
can require connectivity. English TTS depends on the installed engine. Saved slugs stay
in private watch preferences. The reader bundles Playfair Display Bold and Inter Regular under the SIL Open Font License (see src/main/assets/licenses). Tile typography is system-rendered.
The complication and phone synchronization remain out of scope.

## Phone-only update check

Use the two watch APKs from a SINGLE Wear OS preview workflow run. Download the
artifact on Android and extract it. Do not open the APK in the phone installer.
Use Wear Installer 2 on trusted shared Wi-Fi. Enable watch ADB and wireless debugging,
pair using the pairing code and pairing port, then connect to the separate connection
port. Select preview-1 from phone storage. Bookmark Token. Install preview-2 over it
without uninstalling, restart and verify Saved. Turn off both debugging switches.
A new run can have a different debug key. Uninstalling deletes local bookmarks.
The preview ID ends in .preview, so moving to the eventual release is a separate install.

## Acceptance

Check the Galaxy Watch6 44 mm LTE on Wear OS 6 / One UI 8 and a small round emulator.
Try offline RLVR, Recall@k, unknown input, voice cancellation, missing speech engine,
numeric browse, large text, TalkBack, swipe back, touch bezel, Saved and Tile launch.
Compare the daily selection at Pacific midnight with the same corpus on the website.
Measure ordinary voice lookups against the three-tap, ten-second goal.

## Private signing and distribution

Release builds use org.justathoughtblog.epochlex. Reserve the same durable signer
for future phone integration. Keep its backup and passwords outside Git and CI previews.
Run gradle assembleRelease -PwearCode=N with a strictly increasing integer N.
Sign the aligned unsigned output locally with Android build-tools apksigner and a
maintainer-controlled keystore. Verify the signer fingerprint against the previous
release, verify the watch feature and version, then test an in-place upgrade.
Only after human approval attach the signed EpochLex-WearOS-VERSION.apk and SHA-256
checksum to GitHub Releases. This workflow never publishes or accesses release keys.
