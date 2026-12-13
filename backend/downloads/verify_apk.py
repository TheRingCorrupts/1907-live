#!/usr/bin/env python3
"""Verify the exact existing signed testing release, without installing/uploading it."""
import argparse
import hashlib
from pathlib import Path
import re
import subprocess

SIZE=85264444
SHA="a95d5ccfb2de4c8bf4bb471b3de8bfab652edf025e0901860c1c2a1287a0e3fa"
PACKAGE="com.theringcorrupts.live1907"
CERT="b45efd43ad5368231052b21fd32adb717b6d053cc9eeb9144346983b2f40116f"

def verify(path):
    if path.is_symlink() or not path.is_file() or path.stat().st_size != SIZE:
        raise ValueError("APK missing or unexpected size")
    h=hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda:f.read(1024*1024),b""):
            h.update(chunk)
    if h.hexdigest()!=SHA:
        raise ValueError("APK SHA-256 mismatch")
    print("PASS exact release bytes",SHA)

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("apk",type=Path)
    p.add_argument("--apksigner",default="apksigner")
    p.add_argument("--aapt",default="aapt")
    p.add_argument("--expected-cert",default=CERT,help="must match the pinned project-only signer")
    a=p.parse_args()
    if not re.fullmatch(r"[a-fA-F0-9]{64}",a.expected_cert):
        raise ValueError("expected trusted certificate must be 64 hex digits")
    if a.expected_cert.lower()!=CERT:
        raise ValueError("expected certificate differs from pinned project-only signer")
    verify(a.apk)
    out=subprocess.check_output([a.apksigner,"verify","--print-certs",str(a.apk)],text=True)
    certs=re.findall(r"^Signer #\d+ certificate SHA-256 digest: ([a-fA-F0-9]{64})$",out,re.M)
    if len(certs)!=1 or certs[0].lower()!=a.expected_cert.lower():
        raise ValueError("APK signer differs from trusted test signer")
    if not re.search(r"^Signer #1 certificate DN: CN=1907 Plus$",out,re.M):
        raise ValueError("unexpected certificate identity")
    badging=subprocess.check_output([a.aapt,"dump","badging",str(a.apk)],text=True)
    m=re.search(r"^package: name='([^']+)' versionCode='([^']+)' versionName='([^']+)'",badging,re.M)
    if not m or m.groups()!=(PACKAGE,"28","0.6.4.3-alpha01"):
        raise ValueError("APK package/version mismatch")
    print("PASS signature, package and version; no install or upload performed.")

if __name__=="__main__":
    main()
