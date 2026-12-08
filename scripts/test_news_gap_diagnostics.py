import unittest
from news_gap_diagnostics import missing_ticket_links, official_key

class TicketCoverageTests(unittest.TestCase):
    def test_only_article_links_on_official_site(self):
        page = "https://www.comofootball.com/en/latest-news/"
        html = """
        <a href="/en/semm-cumasch-christmas-pack-26/">Christmas pack</a>
        <a href="/en/semm-cumasch-christmas-pack-26/?utm_source=x">Duplicate</a>
        <a href="https://www.comofootball.com/en/como-vs-lecce-ticket-sales-information/">Lecce</a>
        <a href="https://evil.example/en/x-ticket-sales-information/">Untrusted</a>
        <a href="/en/tickets/">Navigation</a>
        <a href="/en/club-statement/">Other news</a>
        """
        self.assertEqual(missing_ticket_links(html,page,[
            "https://comofootball.com/en/como-vs-lecce-ticket-sales-information/"
        ]),["https://comofootball.com/en/semm-cumasch-christmas-pack-26"])
    def test_reject_unsafe_urls(self):
        self.assertIsNone(official_key("https://comofootball.com:1234/x"))
        self.assertIsNone(official_key("http://comofootball.com/x"))
        self.assertIsNone(official_key("https://comofootball.com.evil.example/x"))

if __name__ == "__main__":
    unittest.main()
