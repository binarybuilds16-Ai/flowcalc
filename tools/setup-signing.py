"""One-time setup by the owner with their own GitHub CLI login."""
from pathlib import Path
import base64
import hashlib
import json
import subprocess
import sys

REPO = "binarybuilds16-Ai/flowcalc"
ENV = "flowcalc-signing"
ROOT = f"repos/{REPO}/environments/{ENV}"
SECRET = "FLOWCALC_KEYSTORE_BASE64"
CERT = "0c11fb79f6e242f2551093eb58360db754fcf978b98505c59f38e7ce4e5e5f52"


def api(path, method="GET", body=None):
    raw = subprocess.check_output(
        ["gh", "api", "--method", method, path] + (["--input", "-"] if body else []),
        input=json.dumps(body).encode() if body else None,
    )
    return json.loads(raw)


def check_rules():
    policy = api(ROOT)["deployment_branch_policy"]
    rules = api(ROOT + "/deployment-branch-policies")
    if (not policy or not policy["custom_branch_policies"] or policy["protected_branches"]
            or rules["total_count"] != 1 or
            [(r["type"], r["name"]) for r in rules["branch_policies"]] != [("branch", "main")]):
        sys.exit("Signing environment must allow only the main branch. No key uploaded.")


def main():
    key = Path(sys.argv[1]).expanduser() if len(sys.argv) > 1 else Path.home()/".android/debug.keystore"
    cert = subprocess.check_output(["keytool", "-exportcert", "-alias", "androiddebugkey",
                                    "-keystore", str(key), "-storepass", "android"])
    if hashlib.sha256(cert).hexdigest() != CERT:
        sys.exit("Wrong signing certificate. Use the original FlowCalc 1.7 keystore.")
    if not api("repos/" + REPO)["permissions"]["admin"]:
        sys.exit("Run as repository administrator.")
    listing = api(f"repos/{REPO}/environments?per_page=100")
    if listing["total_count"] > 100:
        sys.exit("Check environment configuration manually.")
    existing = next((e for e in listing["environments"] if e["name"].lower() == ENV), None)
    if existing is None or not existing.get("deployment_branch_policy"):
        api(ROOT, "PUT", {"deployment_branch_policy": {
            "protected_branches": False, "custom_branch_policies": True}})
    if api(ROOT + "/deployment-branch-policies")["total_count"] == 0:
        api(ROOT + "/deployment-branch-policies", "POST", {"name": "main", "type": "branch"})
    check_rules()
    secrets = api(ROOT + "/secrets?per_page=100")
    if secrets["total_count"] > 100:
        sys.exit("Check existing secrets manually.")
    if not any(s["name"] == SECRET for s in secrets["secrets"]):
        subprocess.run(["gh", "secret", "set", SECRET, "--repo", REPO, "--env", ENV],
                       input=base64.b64encode(key.read_bytes()), check=True)
    check_rules()
    api(ROOT + "/secrets/" + SECRET)
    subprocess.run(["gh", "workflow", "run", "build-apk.yml", "--repo", REPO, "--ref", "main"], check=True)
    print("Build requested. Check https://github.com/" + REPO + "/actions/workflows/build-apk.yml")


if __name__ == "__main__":
    main()
