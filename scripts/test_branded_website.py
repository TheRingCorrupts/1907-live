import unittest
from check_branded_website import verify

class WebsiteChecks(unittest.TestCase):
    def test_exact(self):
        self.assertEqual(verify(b"<h1>Privacy</h1>", b"<h1>Privacy</h1>"), "exact bytes")

    def test_email_obfuscation(self):
        raw = bytes([42] + [x ^ 42 for x in b"support@example.com"]).hex()
        before = b'<a href="mailto:support@example.com">support@example.com</a>'
        after = (f'<a href="/cdn-cgi/l/email-protection#{raw}"><span class="__cf_email__" data-cfemail="{raw}">[email&#160;protected]</span></a>'
                 '<script data-cfasync="false" src="/cdn-cgi/scripts/5c5dd728/cloudflare-static/email-decode.min.js"></script>').encode()
        self.assertEqual(verify(before, after), "equivalent HTML")

    def test_stale_content(self):
        with self.assertRaises(ValueError):
            verify(b"<h1>Privacy</h1><p>Current</p>", b"<h1>Privacy</h1><p>Old</p>")

    def test_changed_link(self):
        with self.assertRaises(ValueError):
            verify(b'<a href="mailto:one@example.com">Contact</a>', b'<a href="mailto:two@example.com">Contact</a>')

    def test_unknown_script(self):
        with self.assertRaises(ValueError):
            verify(b"<h1>Privacy</h1>", b'<h1>Privacy</h1><script src="/other.js"></script>')

if __name__ == "__main__":
    unittest.main()
