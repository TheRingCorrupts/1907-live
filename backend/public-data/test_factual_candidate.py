import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

from factual_candidate import project, stage, fetch


def sample():
    season={"startDate":"2026-08-01"}
    teams=[{"id":i,"name":"Como 1907" if i==1 else f"Team {i}","shortName":"Como" if i==1 else f"T{i}",
            "crest":"https://unapproved.invalid/photo"} for i in range(1,21)]
    table={"season":season,"standings":[{"type":"TOTAL","table":[
        {"position":i,"team":t,"playedGames":1 if i in (1,2) else 0,
         "won":int(i==1),"draw":0,"lost":int(i==2),"points":3 if i==1 else 0,
         "goalDifference":1 if i==1 else -1 if i==2 else 0}
        for i,t in enumerate(teams,1)]}]}
    matches=[]
    for i in range(38):
        h,a=(teams[0],teams[i+1]) if i<19 else (teams[i-18],teams[0])
        matches.append({"id":i+1,"season":season,"utcDate":"2026-08-20T18:00:00Z",
            "matchday":i+1,"stage":"REGULAR_SEASON","status":"FINISHED" if i==0 else "TIMED",
            "homeTeam":h,"awayTeam":a,"score":{"fullTime":{"home":1,"away":0}},
            "lineups":[{"photo":"https://unapproved.invalid"}],"venue":"Unreviewed detail"})
    return table,{"matches":matches}


class FactualTests(unittest.TestCase):
    def test_projection_client_shape_and_no_graphics(self):
        t,m=sample()
        table,fixtures=project(t,m,2026)
        self.assertEqual(len(table["standings"][0]["table"]),20)
        self.assertEqual(len(fixtures["matches"]),38)
        self.assertEqual(fixtures["matches"][0]["score"]["fullTime"],{"home":1,"away":0})
        self.assertEqual(fixtures["matches"][1]["score"]["fullTime"],{"home":None,"away":None})
        raw=json.dumps([table,fixtures])
        for bad in ("crest","photo","lineups","venue","https://"):
            self.assertNotIn(bad,raw)
        self.assertEqual(set(fixtures["matches"][0]["homeTeam"]),{"id","name","shortName"})

    def test_wrong_season(self):
        with self.assertRaises(ValueError):
            project(*sample(),2025)

    def test_incomplete_table_or_fixtures(self):
        t,m=sample()
        t["standings"][0]["table"].pop()
        with self.assertRaises(ValueError):
            project(t,m,2026)
        t,m=sample()
        m["matches"].pop()
        with self.assertRaises(ValueError):
            project(t,m,2026)

    def test_duplicate_opponent_or_id(self):
        t,m=sample()
        m["matches"][1]["awayTeam"]=m["matches"][0]["awayTeam"]
        with self.assertRaises(ValueError):
            project(t,m,2026)
        t,m=sample()
        m["matches"][1]["id"]=1
        with self.assertRaises(ValueError):
            project(t,m,2026)

    def test_standings_result_disagreement(self):
        t,m=sample()
        m["matches"][0]["score"]["fullTime"]={"home":0,"away":1}
        with self.assertRaises(ValueError):
            project(t,m,2026)

    def test_strict_name_and_numeric_types(self):
        t,m=sample()
        t["standings"][0]["table"][1]["team"]["name"]="https://unapproved.invalid"
        with self.assertRaises(ValueError):
            project(t,m,2026)
        t,m=sample()
        t["standings"][0]["table"][0]["position"]=True
        with self.assertRaises(ValueError):
            project(t,m,2026)

    def test_unknown_status_or_stage(self):
        for key in ("status","stage"):
            t,m=sample()
            m["matches"][0][key]="UNKNOWN"
            with self.assertRaises(ValueError):
                project(t,m,2026)

    def test_stage_separate_allowlist_and_no_overwrite(self):
        with tempfile.TemporaryDirectory() as folder:
            out=Path(folder)/"dist-factual"
            manifest=stage(*sample(),2026,"adapter",out,"2026-12-13T10:00:00Z")
            self.assertEqual({str(p.relative_to(out)) for p in out.rglob("*") if p.is_file()},
                {"manifest.json","_headers","v1/serie-a/standings.json","v1/serie-a/matches.json"})
            self.assertEqual(manifest["source"],"https://api.1907plus.com/serie-a")
            self.assertIn("Football-Data.org",manifest["attribution"])
            with self.assertRaises(ValueError):
                stage(*sample(),2026,"adapter",out,"2026-12-13T10:00:00Z")

    def test_source_and_credential_gate_before_network(self):
        with patch("factual_candidate.urllib.request.build_opener") as network:
            for src,path,token in (("bad","matches",None),("adapter","private",None),
                                   ("provider","matches",None)):
                with self.assertRaises(ValueError):
                    fetch(src,path,token)
            network.assert_not_called()


if __name__=="__main__":
    unittest.main()
