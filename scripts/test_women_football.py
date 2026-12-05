import copy,datetime as dt,json,unittest
from sync_women_football import DATA,validate,parse_report,parse_table,merge
class Tests(unittest.TestCase):
    def setUp(self):self.data=json.loads(DATA.read_text())
    def test_seed(self):validate(self.data)
    def test_wrong_score(self):
        d=copy.deepcopy(self.data);d["matches"][0]["homeScore"]+=1
        with self.assertRaises(ValueError):validate(d)
    def test_wrong_team(self):
        d=copy.deepcopy(self.data);d["table"][4]["team"]="Como Women"
        with self.assertRaises(ValueError):validate(d)
    def test_table(self):
        rows=self.data["table"]
        html="<table>"+"".join("<tr>"+"".join(f"<td>{x}</td>" for x in [r["position"],"Como 1907" if r["team"]=="Como" else r["team"],r["played"],r["won"],r["drawn"],r["lost"],max(r["goalDifference"],0),max(-r["goalDifference"],0),r["goalDifference"],r["points"]])+"</tr>" for r in rows)+"</table>"
        self.assertEqual(parse_table(html),rows)
        with self.assertRaises(ValueError):parse_table("<table></table>")
    def test_report(self):
        html="<p>22/11/2026, 22:05</p><p>Risultati dell’8ª giornata di Serie A Women Athora 2026/27</p><p>Fiorentina-Como 1907 4-3</p><p>Programma della 9ª giornata di Serie A Women Athora 2026/27</p><p>Como 1907-Parma (domenica 13 ore 15:00)</p>"
        rows=parse_report(html,"https://www.figc.it/it/serie-a-women/news/test",self.data["matches"])
        self.assertEqual(rows[0][0],"W-SA-8");self.assertEqual(rows[0][1]["homeScore"],4)
        self.assertEqual(rows[1][0],"W-SA-9");self.assertEqual(rows[1][1]["time"],"15:00")
        self.assertEqual(parse_report(html.replace("Fiorentina-Como 1907","Fiorentina-Como Women"),"https://www.figc.it/it/serie-a-women/news/test",self.data["matches"])[0][0],"W-SA-9")
    def test_conflict(self):
        with self.assertRaises(ValueError):merge(self.data,self.data["table"],[("W-SA-8",{"homeScore":0,"awayScore":0},dt.date(2026,11,22))])
if __name__=="__main__":unittest.main()
