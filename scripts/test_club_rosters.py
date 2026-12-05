import unittest
from sync_club_rosters import parse,check_change,merge,signature
def fixture(team="men"):
    heading="Men's First Team" if team=="men" else "Women's First Team"
    return "<h2>"+heading+"</h2>"+"".join("<h3>"+p+"</h3>"+"".join(f'<a href="/en/player/test-{i}/"><span>{i}</span><span>Player Name {chr(65+i)}</span></a>' for i in range(start,start+5)) for p,start in [("Goalkeepers",1),("Defenders",6),("Midfielders",11),("Forwards",16)])
class RosterTests(unittest.TestCase):
    def test_complete(self):
        rows=parse(fixture(),"https://comofootball.com/en/players/","men")
        self.assertEqual(len(rows),20)
        self.assertEqual(rows[0]["number"],1)
        self.assertEqual(len(merge([],rows)),20)
    def test_wrong_team(self):
        with self.assertRaises(ValueError):parse(fixture(),"https://comofootball.com/en/players/","women")
    def test_partial(self):
        with self.assertRaises(ValueError):parse("<h2>Men's First Team</h2>","https://comofootball.com/en/players/","men")
    def test_mass_removal(self):
        rows=parse(fixture(),"https://comofootball.com/en/players/","men")
        with self.assertRaises(ValueError):check_change(rows,rows[:10])
    def test_unchanged(self):
        rows=parse(fixture(),"https://comofootball.com/en/players/","men")
        check_change(rows,rows)
        self.assertEqual(signature(rows),signature(merge([],rows)))
if __name__=="__main__":unittest.main()
