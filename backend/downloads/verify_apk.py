#!/usr/bin/env python3
"""Verify the exact existing signed testing release, without installing/uploading it."""
import argparse
import hashlib
from pathlib import Path
import re
import subprocess

SIZE=85220573
SHA="c57b920ba63296630eb78cbfebe92855f170a45927bf14722e81dd0eab8bbf6b"
PACKAGE="com.theringcorrupts.live1907"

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
    p.add_argument("--expected-cert",required=True,help="trusted installed/test signing certificate SHA-256, not a secret")
    a=p.parse_args()
    if not re.fullmatch(r"[a-fA-F0-9]{64}",a.expected_cert):
        raise ValueError("expected trusted certificate must be 64 hex digits")
    verify(a.apk)
    out=subprocess.check_output([a.apksigner,"verify","--print-certs",str(a.apk)],text=True)
    certs=re.findall(r"^Signer #\d+ certificate SHA-256 digest: ([a-fA-F0-9]{64})$",out,re.M)
    if len(certs)!=1 or certs[0].lower()!=a.expected_cert.lower():
        raise ValueError("APK signer differs from trusted test signer")
    badging=subprocess.check_output([a.aapt,"dump","badging",str(a.apk)],text=True)
    m=re.search(r"^package: name='([^']+)' versionCode='([^']+)' versionName='([^']+)'",badging,re.M)
    if not m or m.groups()!=(PACKAGE,"27","0.6.4.2-alpha01"):
        raise ValueError("APK package/version mismatch")
    print("PASS signature, package and version; no install or upload performed.")

if __name__=="__main__":
    main()
