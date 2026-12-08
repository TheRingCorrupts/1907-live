import unittest
from release_order import release_key

class ReleaseOrderTests(unittest.TestCase):
    def test_numeric_builds(self):
        self.assertGreater(release_key("0.4.9.5", "179"), release_key("0.4.9.5", "177"))
        self.assertGreater(release_key("0.4.9.5", "100"), release_key("0.4.9.5", "99"))
    def test_version_priority(self):
        self.assertGreater(release_key("0.5.0", "180"), release_key("0.4.9.6", "999"))
        self.assertGreater(release_key("0.4.9.10", "1"), release_key("0.4.9.9", "999"))
        self.assertEqual(release_key("0.5.0", "1"), release_key("0.5.0.0", "1"))
    def test_invalid_fails_closed(self):
        for version, build in [("latest","12"),("0.5.0","unknown"),("0.5.0","-1")]:
            with self.assertRaises(ValueError):
                release_key(version, build)

if __name__ == "__main__":
    unittest.main()
