from pathlib import Path
import shutil
import tempfile
import unittest
from verify_bootstrap import ROOT, EXPECTED, validate, live
import json

class BootstrapTests(unittest.TestCase):
    def test_exact_assets(self):
        validate()

    def test_reject_extra_asset(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            shutil.copy(ROOT / "wrangler.bootstrap.toml", root)
            shutil.copytree(ROOT / "bootstrap", root / "bootstrap")
            (root / "bootstrap" / "snapshot.json").write_text("{}")
            with self.assertRaises(ValueError):
                validate(root)

    def test_reject_wrong_route(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            shutil.copytree(ROOT / "bootstrap", root / "bootstrap")
            config = (ROOT / "wrangler.bootstrap.toml").read_text()
            (root / "wrangler.bootstrap.toml").write_text(config.replace("data.1907plus.com", "api.1907plus.com"))
            with self.assertRaises(ValueError):
                validate(root)

    def test_live_contract(self):
        def fake(path):
            if path == "/ready.json":
                return 200, json.dumps(EXPECTED).encode(), {"Cache-Control": "no-store", "X-Content-Type-Options": "nosniff"}
            return 404, b"", {}
        live(fake)

    def test_reject_unexpected_exposure(self):
        def fake(path):
            if path == "/ready.json":
                return 200, json.dumps(EXPECTED).encode(), {"Cache-Control": "no-store", "X-Content-Type-Options": "nosniff"}
            return 200, b"{}", {}
        with self.assertRaises(ValueError):
            live(fake)
