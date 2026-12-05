import datetime as dt,unittest
from sync_coaches import extract
URL="https://comofootball.com/en/new-coach/"
def sample(title,day=None):
    date=(day or dt.date.today()).isoformat()
    return f'<meta property="article:published_time" content="{date}T10:00:00Z"><h1>{title}</h1>'
class CoachTests(unittest.TestCase):
    def test_explicit(self):
        team,coach=extract(sample("Example Coach Appointed Head Coach of Como 1907 Women's First Team"),URL)
        self.assertEqual(team,"women")
        self.assertEqual(coach["name"],"Example Coach")
    def test_men(self):
        self.assertEqual(extract(sample("Como 1907 Men Appoints Example Coach as Head Coach"),URL)[0],"men")
    def test_old(self):
        self.assertIsNone(extract(sample("Example Coach Appointed Head Coach of Como 1907 Men's First Team",dt.date.today()-dt.timedelta(days=91)),URL))
    def test_no_date(self):
        self.assertIsNone(extract("<h1>Example Coach Appointed Head Coach of Como 1907 Women's First Team</h1>",URL))
    def test_uncertain(self):
        self.assertIsNone(extract(sample("Example Coach linked with Como 1907"),URL))
        self.assertIsNone(extract(sample("Example Coach Appointed Head Coach of Como 1907 Academy"),URL))
if __name__=="__main__":unittest.main()
