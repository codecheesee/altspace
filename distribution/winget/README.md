# WinGet submission preparation

The old 2.0.0-preview submission (microsoft/winget-pkgs#457883) was closed after inactivity. The versioned manifests under this directory for 2.0.0-preview, 2.2.0 and 2.3.0 are **historical, not approved for submission** (old schema; 2.3.0 installer hash is a placeholder). Do not submit them.

This workflow prepares the next reviewed stable release only. It neither creates a release nor submits a PR.

1. Review the actual app behavior, privacy policy, exact pricing/entitlement and disclosure statements. Publish and independently verify the privacy URL `https://codecheesee.github.io/altspace/privacy.html` and a private privacy request contact route before submission.
2. Build and test the next distinct stable version, align package/Tauri/Cargo/release metadata and all release manifests to the real version and artifacts. Do not overwrite v2.3.1, and never guess checksums. Run Windows CI and release-artifact verification. Test the candidate installer on Windows 10/11 x64 with clean install, silent install, upgrade, launch, hotkey, clipboard/privacy behavior, trial/license behavior, extension restrictions and uninstall. Confirm publisher/display name and independent signature status; community builds may be unsigned.
3. Only with owner approval publish the verified release and its SHA256SUMS.txt. Verify the final bytes.
4. Generate the manifest set using `python scripts/prepare_winget.py --version <new-version> --reviewed-candidate --output winget-draft`. GitHub's official release asset and publisher checksum, the actual installer bytes and the GitHub asset digest must all agree. The generator verifies all three official schema 1.28.0 documents. On Windows use `winget validate --manifest <version-folder>`. The manual workflow can perform these validations and upload the generated YAML files without submitting them.
5. On a disposable Windows test VM, verify install/uninstall with the exact published installer via local WinGet manifest. Inspect uninstall registry metadata and silent switches before submitting; don't claim those tests until they've passed.
6. Verify the identifier is not already accepted in Microsoft's community repo. With explicit owner approval, open a **new** PR under `manifests/c/codecheesee/altspace/<new-version>/` using the three tested files and moderator-response notes. Do not use automated submission. Sign the CLA if Microsoft requires it.

For a historical evidence-only manifest set, `python scripts/prepare_winget.py --version 2.3.1 --historical-draft --output winget-historical-draft`. That build has different behavior, the public privacy URL is not yet verified, and it lacks the current maintenance changes. This is intentionally not submit-ready.
