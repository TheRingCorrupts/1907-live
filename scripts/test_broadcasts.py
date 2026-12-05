import unittest
from sync_broadcasts import extract, parse_date, parse_listing
URL="https://comofootball.com/en/match-preview-monza-como-1907/"
FIX=[{"date":"2026-12-05","home":"Monza","away":"Como","competition":"Serie A"}]
HTML="""<h1>Match Preview | Monza-Como 1907</h1>
<p>Match details:</p><ul><li><b>Date:</b> December 5th 2026</li></ul>
<h3>Where to watch:</h3><ul><li>Italia: Dazn</li><li>UK: Dazn</li>
<li>Latin America: ESPN &amp; Disney +</li><li>Mena: STARZPLAY</li>
<li>Rest of the World: Check local listings</li></ul><p>Other unrelated information</p>"""
class Tests(unittest.TestCase):
    def test_exact(self):
        e=extract(HTML,URL,FIX)
        self.assertEqual(len(e["listings"]),4)
        self.assertEqual(e["listings"][0]["services"],["DAZN"])
        self.assertEqual(e["listings"][2]["services"],["ESPN","Disney+"])
    def test_wrong_date(self):
        self.assertIsNone(extract(HTML.replace("5th","6th"),URL,FIX))
    def test_wrong_team(self):
        self.assertIsNone(extract(HTML.replace("Monza-Como","Milan-Como"),URL,FIX))
    def test_women(self):
        self.assertIsNone(extract(HTML.replace("Match Preview","Women Match Preview"),URL,FIX))
    def test_combined_countries(self):
        self.assertEqual(parse_listing("Germany / Austria / Switzerland: DAZN")["countries"],["DE","AT","CH"])
        self.assertEqual(parse_listing("Indonesia: beIN")["countries"],["ID"])
        self.assertIsNone(parse_listing("Germany / Unknown: DAZN"))
    def test_italian_preview(self):
        self.assertIsNotNone(extract(HTML.replace("Match Preview","Anteprima partita"),URL,FIX))
    def test_unknown(self):
        self.assertIsNone(parse_listing("Rest of the World: check listings"))
        self.assertEqual(parse_date("Data: 5 Dicembre 2026"),"2026-12-05")
if __name__=="__main__":unittest.main()
