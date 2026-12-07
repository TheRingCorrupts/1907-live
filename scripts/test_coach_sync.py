import datetime as dt
import unittest
from sync_club_coaches import appointment, apply, named_photos, fill_missing_coach_photos
from sync_club_rosters import refresh_photos

class CoachSync(unittest.TestCase):
    def test_explicit_women(self):
        self.assertEqual(appointment("<p>Como 1907 Femminile annuncia la nomina di Nils Nielsen come allenatore ad interim della prima squadra femminile.</p>"),("women","Nils Nielsen","interim"))
    def test_explicit_men(self):
        self.assertEqual(appointment("<p>Como 1907 announces the appointment of Cesc Fàbregas as head coach of the men's first team.</p>"),("men","Cesc Fàbregas","head"))
    def test_ambiguous_and_other_roles(self):
        for body in [
            "Como 1907 Women announces the appointment of Nils Nielsen as Technical Director.",
            "Como 1907 announces the appointment of Nils Nielsen as head coach.",
            "Como 1907 Femminile annuncia la nomina di Nils Nielsen come allenatore della prima squadra femminile dalla prossima stagione.",
            "<blockquote>Como 1907 Femminile annuncia la nomina di Nils Nielsen come allenatore della prima squadra femminile.</blockquote>",
            "Como 1907 Femminile annuncia la nomina di Nils Nielsen come allenatore in seconda.",
            "Como 1907 Femminile annuncia la nomina di Nils Nielsen come allenatore della prima squadra femminile. Forse."
        ]: self.assertIsNone(appointment(body),body)
    def test_source_age_and_history(self):
        now=dt.datetime(2026,12,8,12,tzinfo=dt.timezone.utc)
        record={"name":"Selena Mazzantini","verifiedAt":"2026-12-05","sourceURL":"https://comofootball.com/old/"}
        roster={"revision":4,"coaches":{"women":dict(record),"men":{"name":"Cesc Fàbregas","verifiedAt":"2026-12-05"}}}
        body="Como 1907 Women announces the appointment of Nils Nielsen as interim head coach."
        self.assertFalse(apply(roster,[(now,"https://example.com/fake/",body)],now))
        self.assertFalse(apply(roster,[(now-dt.timedelta(days=10),"https://comofootball.com/old/",body)],now))
        self.assertTrue(apply(roster,[(now,"https://comofootball.com/new/",body)],now))
        self.assertEqual(roster["revision"],5)
        self.assertEqual(roster["coaches"]["women"]["role"],"interim")
        self.assertEqual(roster["coachHistory"]["women"][0]["name"],"Selena Mazzantini")
        self.assertFalse(apply(roster,[(now,"https://comofootball.com/new/",body)],now))
    def test_missing_coach_photo(self):
        now=dt.datetime(2026,12,8,12,tzinfo=dt.timezone.utc)
        link="https://comofootball.com/announcement/"
        photo="https://d251ktlxwvtnkw.cloudfront.net/wp-content/uploads/nils.jpg"
        html=f'<img alt="Nils Nielsen" data-src="{photo}" src="https://example.com/placeholder.png">'
        roster={"coaches":{"men":{"name":"Cesc Fàbregas","photoURL":"existing"},"women":{"name":"Nils Nielsen","sourceURL":link,"photoURL":None}}}
        self.assertEqual(named_photos(html,link,"Nils Nielsen"),{photo})
        self.assertFalse(named_photos(html,"https://example.com/", "Nils Nielsen"))
        self.assertFalse(named_photos(html,link,"Selena Mazzantini"))
        self.assertFalse(named_photos('<img alt="Nils Nielsen" src="https://example.com/nils.jpg">',link,"Nils Nielsen"))
        self.assertFalse(named_photos("<blockquote>"+html+"</blockquote>",link,"Nils Nielsen"))
        other=photo.replace("nils.jpg","different.jpg")
        self.assertFalse(fill_missing_coach_photos(roster,[(now,link,html+html.replace(photo,other))],now,fetch=lambda url:""))
        self.assertTrue(fill_missing_coach_photos(roster,[],now,fetch=lambda url:html if url==link else ""))
        self.assertEqual(roster["coaches"]["women"]["photoURL"],photo)
        self.assertFalse(fill_missing_coach_photos(roster,[],now,fetch=lambda url:html.replace(photo,other)))
    def test_player_photo_only_refresh(self):
        photo="https://d251ktlxwvtnkw.cloudfront.net/wp-content/uploads/player.jpg"
        player={"name":"Test Player","photoURL":None,"number":2}
        observation=[{"name":"Test Player","photoURL":photo}]
        self.assertFalse(refresh_photos([player],[observation]))
        self.assertFalse(refresh_photos([player],[observation,[{"name":"Test Player","photoURL":photo.replace("player.jpg","other.jpg")}]]))
        self.assertTrue(refresh_photos([player],[observation,observation]))
        self.assertEqual(player["photoURL"],photo)
        self.assertEqual(player["number"],2)
        self.assertFalse(refresh_photos([player],[observation,observation]))
if __name__=="__main__": unittest.main()
