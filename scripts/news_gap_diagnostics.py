"""Conservative, read-only coverage comparison of public official ticket links."""
import re
from html.parser import HTMLParser
from urllib.parse import urljoin, urlsplit

OFFICIAL = {"comofootball.com", "www.comofootball.com"}
TICKET_SLUG = re.compile(r"(?:christmas-pack|autumn-pack|info-biglietti|ticket-sales-information|info-tickets|ticket-info-sales|modalita-di-vendita)(?:-|$)", re.I)

def official_key(url, base="https://comofootball.com/"):
    try:
        parts = urlsplit(urljoin(base, url))
        if (parts.scheme != "https" or parts.hostname not in OFFICIAL or
                parts.username is not None or parts.password is not None or parts.port is not None):
            return None
        return "https://comofootball.com" + (parts.path.rstrip("/") or "/")
    except (ValueError, TypeError):
        return None

class TicketLinks(HTMLParser):
    def __init__(self, base):
        super().__init__(convert_charrefs=True)
        self.base = base
        self.links = set()
    def handle_starttag(self, tag, attrs):
        if tag != "a": return
        href = dict(attrs).get("href")
        if not href: return
        link = official_key(href, self.base)
        if not link: return
        segments = urlsplit(link).path.strip("/").split("/")
        if len(segments) == 1 or (len(segments) == 2 and segments[0] == "en"):
            slug = segments[-1]
            if TICKET_SLUG.search(slug) and "-" in slug:
                self.links.add(link)

def missing_ticket_links(html, page, known):
    parser = TicketLinks(page)
    parser.feed(html)
    keys = {key for u in known if (key:=official_key(u))}
    return sorted(parser.links - keys)
