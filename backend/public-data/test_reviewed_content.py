import hashlib
import tempfile
import unittest
from pathlib import Path
from editorial_candidate import encode
from reviewed_content import prepare
class ReviewedContentTest(unittest.TestCase):
    def test_exact_approval_and_projection(self):
        with tempfile.TemporaryDirectory() as d:
            root=Path(d)
            raw=encode({"schema":1,"revision":14,"news":[]})
            (root/"editorial.json").write_bytes(raw)
            row={"dataset":"editorial","sha256":hashlib.sha256(raw).hexdigest(),"revision":14,"rightsReviewed":True,"freshnessReviewed":True}
            doc={"schema":1,"datasets":[row]}
            self.assertIn("/v1/editorial.json",prepare(root,doc))
            for change in ({"rightsReviewed":False},{"freshnessReviewed":False},{"revision":13},{"sha256":"0"*64},{"dataset":"snapshot"}):
                with self.assertRaises(ValueError):
                    prepare(root,{"schema":1,"datasets":[row|change]})
            bad=encode({"schema":1,"revision":14,"news":[],"players":[]})
            (root/"editorial.json").write_bytes(bad)
            with self.assertRaises(ValueError):
                prepare(root,{"schema":1,"datasets":[row|{"sha256":hashlib.sha256(bad).hexdigest()}]})
