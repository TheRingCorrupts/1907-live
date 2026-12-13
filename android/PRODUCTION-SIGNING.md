# Production signing candidate (build 28)

This branch uses the new project-only certificate CN=1907 Plus. The expected public certificate SHA-256 is b45efd43ad5368231052b21fd32adb717b6d053cc9eeb9144346983b2f40116f.

The candidate workflow is restricted to android-domain-migration and uses the android-production-signing environment. Restrict that environment to the same branch and require owner approval. Keep ANDROID_TEST_RELEASES=false for the old public release workflow. The new job has read-only repository permissions and does not publish a release or update channel.

Environment secrets: ANDROID_KEYSTORE_B64, ANDROID_KEYSTORE_PASSWORD, ANDROID_KEY_PASSWORD, ANDROID_ARTIFACT_PASSWORD (independent 64 lowercase hex characters from openssl rand -hex 32). The workflow uses the fixed public alias 1907-production; no alias secret is required for this candidate. Save the artifact password separately in a password manager. Never commit or paste secrets. Keep encrypted backups of both signing keystores.

The public repository's Actions artifacts are not private storage. Only an AES-256 GPG encrypted APK, a SHA-256 checksum and a public receipt are uploaded. The job verifies the pinned certificate before signing, verifies package/version/signer and APK signature afterward, and decrypts and compares the encrypted output before upload. The artifact expires after seven days. The plaintext signed APK and keystore are temporary files, removed at the end of the step.

Download and unzip the candidate artifact locally. Run gpg --output 1907-plus-android.apk --decrypt 1907-plus-android.apk.gpg (enter artifact password when prompted), sha256sum -c SHA256SUMS, and apksigner verify --verbose --print-certs 1907-plus-android.apk. Compare the certificate and receipt. Do not install until deciding whether local tester data can be lost: the new signing identity cannot update the old installation in place. Do not publish the candidate or change the download service until tests and source rights are reviewed. Existing GitHub release 27 and update channel remain unchanged. The R2 worker is still disabled and pins build 27; a separate reviewed migration is needed for build 28. This is a signing candidate, not an app-store or public release.

The current certificate replaces the unused first production candidate as a precaution. The workflow accepts the single trailing LF produced by openssl rand when a password file is uploaded through gh secret set; the actual password must still consist of exactly 64 lowercase hex characters. No old certificate is trusted by this candidate.
