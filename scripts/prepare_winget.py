"""Read-only release-to-WinGet manifest preparation. Never submits a PR."""
from __future__ import annotations
import argparse, hashlib, json, re, urllib.request
from pathlib import Path
import jsonschema
import yaml

PACKAGE = "codecheesee.altspace"
REPO = "https://github.com/codecheesee/altspace"
API = "https://api.github.com/repos/codecheesee/altspace"
PRIVACY = "https://codecheesee.github.io/altspace/privacy.html"
SCHEMA = "1.28.0"
ASSET = "AltSpace-Setup-x64.exe"
CURRENT_DESCRIPTION = (
    "AltSpace is a local-first Windows x64 command palette with app and file search, "
    "clipboard history, calculator, developer port tools, games and optional local Ollama AI. "
    "Core features are free; selected advanced actions are limited to 100 per 30 days, "
    "with a separate 7-day beta trial for selected controls. Optional supporter benefits "
    "require verified entitlement; GitHub sign-in is optional for core use. Confirm any "
    "sponsorship cost and billing on the external provider before purchase. Bring-your-own-key "
    "cloud AI uses the chosen provider and may incur provider charges. This build does not "
    "offer verified hosted AltSpace AI or team/multi-device cloud sync. Clipboard history "
    "is off by default; enabling it captures newly copied text in memory for the session and filters recognizable secrets. Disable to clear history. Network requests "
    "include update, entitlement and currency data; optional sign-in, AI and feedback "
    "can send information to third parties. The online extension catalog is disabled; "
    "bundled examples are browse-only and script installation and execution are blocked."
)
HISTORICAL_DESCRIPTION = CURRENT_DESCRIPTION.replace(
    "is off by default; enabling it captures newly copied text in memory for the session and filters recognizable secrets. Disable to clear history.",
    "reads clipboard text in memory while the app runs and filters recognizable secrets."
).replace(
    "The online extension catalog is disabled; bundled examples are browse-only and script installation and execution are blocked.",
    "The extension catalog can retrieve and cache a remote registry; script installation and execution are blocked pending migration."
)

def get(url: str) -> bytes:
    request = urllib.request.Request(url, headers={"User-Agent": "AltSpace-WinGet-preparation", "Accept": "*/*"})
    with urllib.request.urlopen(request, timeout=90) as response:
        if response.status != 200:
            raise ValueError(f"Expected HTTP 200: {url}")
        return response.read()

def check_release(version: str, get_bytes=get):
    if not re.fullmatch(r"\d+\.\d+\.\d+", version):
        raise ValueError("Only explicit stable numeric versions are accepted")
    release = json.loads(get_bytes(f"{API}/releases/tags/v{version}"))
    if release.get("draft") or release.get("prerelease") or release.get("tag_name") != f"v{version}":
        raise ValueError("Not an explicitly published stable release")
    assets = release["assets"]
    installer = next(a for a in assets if a["name"] == ASSET)
    checksums = next(a for a in assets if a["name"] == "SHA256SUMS.txt")
    expected_url = f"{REPO}/releases/download/v{version}/{ASSET}"
    expected_checksum_url = f"{REPO}/releases/download/v{version}/SHA256SUMS.txt"
    if installer["browser_download_url"] != expected_url or checksums["browser_download_url"] != expected_checksum_url:
        raise ValueError("Unexpected asset provenance")
    blob = get_bytes(expected_url)
    actual = hashlib.sha256(blob).hexdigest()
    if blob[:2] != b"MZ" or len(blob) != installer["size"]:
        raise ValueError("Installer bytes are not the expected Windows executable")
    lines = get_bytes(expected_checksum_url).decode("utf-8-sig").splitlines()
    matches = [line.split()[0].lower() for line in lines if len(line.split()) == 2 and line.split()[-1].lstrip("*") == ASSET]
    if len(matches) != 1 or matches[0] != actual:
        raise ValueError("Publisher checksum does not match downloaded installer")
    if installer.get("digest") != f"sha256:{actual}":
        raise ValueError("GitHub release digest missing or does not match downloaded installer")
    return {"version": version, "tag": release["tag_name"], "asset_id": installer["id"],
            "sha256": actual, "size": len(blob), "url": expected_url,
            "checksum_url": expected_checksum_url, "release_url": release["html_url"]}

def build_manifests(evidence, historical=False):
    common = dict(PackageIdentifier=PACKAGE, PackageVersion=evidence["version"])
    return {
        "version": (f"{PACKAGE}.yaml", dict(**common, DefaultLocale="en-US", ManifestType="version", ManifestVersion=SCHEMA)),
        "installer": (f"{PACKAGE}.installer.yaml", dict(**common, InstallerType="nullsoft",
            InstallModes=["interactive","silent"],
            Installers=[dict(Architecture="x64", InstallerUrl=evidence["url"],
                InstallerSha256=evidence["sha256"].upper(), Scope="user", UpgradeBehavior="install")],
            ManifestType="installer", ManifestVersion=SCHEMA)),
        "defaultLocale": (f"{PACKAGE}.locale.en-US.yaml", dict(**common, PackageLocale="en-US",
            Publisher="Codecheesee", PublisherUrl="https://github.com/codecheesee",
            PublisherSupportUrl=f"{REPO}/issues", PrivacyUrl=PRIVACY, PackageName="AltSpace",
            PackageUrl="https://codecheesee.github.io/altspace/", License="Apache-2.0",
            LicenseUrl=f"https://raw.githubusercontent.com/codecheesee/altspace/v{evidence['version']}/LICENSE",
            ShortDescription="Windows command palette with local search, clipboard and developer tools.",
            Description=HISTORICAL_DESCRIPTION if historical else CURRENT_DESCRIPTION,
            Moniker="altspace", Tags=["productivity","launcher","command-palette","devtools","clipboard","search"],
            ManifestType="defaultLocale", ManifestVersion=SCHEMA))
    }

def validate_manifests(manifests, get_bytes=get):
    for kind, (_, data) in manifests.items():
        url = f"https://aka.ms/winget-manifest.{kind}.{SCHEMA}.schema.json"
        schema = json.loads(get_bytes(url))
        jsonschema.Draft7Validator(schema).validate(data)

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--version", required=True)
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--historical-draft", action="store_true", help="v2.3.1 evidence only; do not submit")
    parser.add_argument("--reviewed-candidate", action="store_true", help="Confirms owner reviewed released build, policy and disclosures; no submission")
    args=parser.parse_args()
    if args.historical_draft:
        if args.version != "2.3.1" or args.reviewed_candidate:
            parser.error("Historical evidence is restricted to existing v2.3.1")
    else:
        if not args.reviewed_candidate or args.version == "2.3.1":
            parser.error("Future released candidate requires explicit reviewed-candidate flag and distinct version")
        policy=get(PRIVACY).decode("utf-8",errors="replace")
        if "AltSpace Privacy Policy" not in policy or "clipboard" not in policy.lower():
            raise ValueError("Public product privacy page not verified")
    evidence=check_release(args.version)
    manifests=build_manifests(evidence,historical=args.historical_draft)
    validate_manifests(manifests)
    output=args.output/"manifests"/"c"/"codecheesee"/"altspace"/args.version
    output.mkdir(parents=True,exist_ok=True)
    for kind,(name,data) in manifests.items():
        schema=f"https://aka.ms/winget-manifest.{kind}.{SCHEMA}.schema.json"
        # Safe quoted scalars preserve exact numeric-looking strings.
        document=yaml.safe_dump(data,sort_keys=False,allow_unicode=True)
        roundtrip=yaml.safe_load(document)
        assert roundtrip==data
        (output/name).write_text(f"# yaml-language-server: $schema={schema}\n{document}",encoding="utf-8")
    evidence["manifest_schema"]=SCHEMA
    evidence["schema_validation"]="All 3 official Draft-07 JSON Schemas passed"
    evidence["historical_draft"]=args.historical_draft
    (args.output/"evidence.json").write_text(json.dumps(evidence,indent=2)+"\n",encoding="utf-8")
    print(json.dumps(evidence,indent=2))
    print(f"Prepared: {output}; Windows winget validation and installation tests remain required. No submission performed.")
if __name__ == "__main__":
    main()
