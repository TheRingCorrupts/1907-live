import json
from pathlib import Path
import unittest
from editorial_candidate import project

def sample():
    return {"schema":1,"revision":14,"matches":[{"secret":"not included"}],
            "news":[{"id":"note","date":"2026-12-07","category":"Tickets","title":"Our note",
                     "titleIT":"Nostra nota","url":"https://comofootball.com/note","urlIT":"https://comofootball.com/note",
                     "publisher":"Como 1907","credit":"1907 Plus","imageURL":"https://example.com/photo",
                     "rawBody":"not included","rights":"not proof"}]}

class EditorialCandidateTests(unittest.TestCase):
    def test_strict_projection(self):
        r=project(sample())
        self.assertEqual(set(r),{"schema","revision","news"})
        self.assertEqual(len(r["news"]),1)
        for key in ("imageURL","rawBody","rights","matches"):
            self.assertNotIn(key,r["news"][0])
    def test_external_credit_excluded(self):
        s=sample()
        s["news"][0]["credit"]="RSS"
        self.assertEqual(project(s)["news"],[])
    def test_paused_publisher_excluded(self):
        s=sample()
        s["news"][0]["publisher"]="Calcio Como"
        self.assertEqual(project(s)["news"],[])
    def test_bad_records_rejected(self):
        for key,value in (("url","http://example.com"),("urlIT","https://user@example.com"),("date","2026-99-99"),("category","unknown")):
            s=sample()
            s["news"][0][key]=value
            with self.assertRaises(ValueError):
                project(s)
        s=sample()
        s["news"].append(s["news"][0])
        with self.assertRaises(ValueError):
            project(s)
    def test_committed_snapshot_projection(self):
        source=Path(__file__).resolve().parents[2]/"data/snapshot.json"
        s=json.loads(source.read_text())
        r=project(s)
        self.assertEqual(len(r["news"]),sum(x.get("credit") in {"1907 Plus","1907 Live"} and x.get("publisher") in {"Como 1907","Como 1907 (IT)","Official tickets"} for x in s["news"]))
        self.assertTrue(all("imageURL" not in x for x in r["news"]))

if __name__=="__main__":
    unittest.main()
