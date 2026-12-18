# Private source / public distribution cutover

The existing public IPA v0.7.2-build-283 was mirrored byte-for-byte, and the five existing publicly accessible runtime JSON files were copied from the tested baseline. The destination contains no application source tree. Historical entries in the new listing are deliberately limited to releases actually mirrored.

Before enabling release publication:
1. Owner creates a fine-grained GitHub credential restricted to **1907-plus-distribution** only, with Contents read/write and no source repository access. Set it in the source repository Actions secret **DISTRIBUTION_TOKEN**. Never paste the credential in chat or commit it.
2. Keep the source repo public until the draft PR builds, the owner tests the new IPA, and the public download and data fetches are verified. Test the legal/support pages on 1907plus.com.
3. Owner approves merge and enables repository variable **DISTRIBUTION_READY=true**. Run Build 1907 Plus and Mirror approved public runtime data on main. Verify published assets, checksums and SideStore source.
4. Existing SideStore users must add the new source URL: https://raw.githubusercontent.com/TheRingCorrupts/1907-plus-distribution/main/source.json. The old raw URL cannot redirect after privatization. Existing app builds with hardcoded old paths must be updated before changing visibility.
5. Check Android branch and Cloudflare website/backend independently before switching repository visibility; their deployments may have additional public GitHub dependencies.
6. Owner explicitly approves visibility change after test results. Confirm private clone/build permission, CI minutes/budget, Pages integration, and public URLs afterward. Previously public clones cannot be recalled.

This migration does not change sign-in, Apple signing, release permissions or data rights. The new data mirror is a gated three-hour fallback for the same public JSON allowlist; live worker routes remain unchanged. No token is exposed to pull-request builds.
