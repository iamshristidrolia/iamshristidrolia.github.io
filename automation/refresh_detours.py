"""Free, bounded RSS selection for the public shelf; no model or private inputs."""
import argparse
from collections import Counter
from datetime import date, datetime, timezone
from email.utils import parsedate_to_datetime
from hashlib import sha256
from html import unescape
from html.parser import HTMLParser
import json
import math
from pathlib import Path
import re
import urllib.request
from urllib.parse import urlsplit, urlunsplit
import xml.etree.ElementTree as ET

from detour_shelf import detour_shelf

# Official research publishers; topics describe the feed, not inferred findings.
FEEDS = [
    ('NASA', 'Space Tech', 'https://www.nasa.gov/technology/feed/'),
    ('MIT News', 'AI', 'https://news.mit.edu/rss/topic/artificial-intelligence2'),
    ('MIT News', 'Invention', 'https://news.mit.edu/topic/mitrobotics-rss.xml'),
    ('Google Research', 'Research', 'https://research.google/blog/rss/'),
    ('Microsoft Research', 'Computing', 'https://www.microsoft.com/en-us/research/feed/'),
]
HOSTS = {'www.nasa.gov', 'science.nasa.gov', 'news.mit.edu', 'research.google', 'www.microsoft.com'}
SKIP = re.compile(r'\b(obituary|appointed|appointment|steps? down|award|fellowship|scholarship|symposium|conference|webinar|podcast|roundup|mission overview|at an event|anniversary|phd program|attendees|call for|registration)\b', re.I)
SHELF = re.compile(r'<link rel="stylesheet" href="/assets/detour-shelf\.css[^\"]*">.*?</section><script src="/assets/detour-shelf\.js[^\"]*" defer></script>', re.S)


def canonical(url):
    parts = urlsplit(url.strip())
    if parts.scheme != 'https' or parts.hostname not in HOSTS or parts.username or parts.password or parts.port not in (None, 443):
        raise ValueError('URL is outside the approved HTTPS publishers')
    return urlunsplit(('https', parts.netloc.lower(), parts.path.rstrip('/') or '/', '', ''))


class SafeRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        canonical(newurl)
        return super().redirect_request(req, fp, code, msg, headers, newurl)


def fetch(url):
    canonical(url)
    req = urllib.request.Request(url, headers={'User-Agent': 'WorthADetour/1.0 (+https://iamshristidrolia.github.io/)'})
    with urllib.request.build_opener(SafeRedirect()).open(req, timeout=20) as response:
        canonical(response.url)
        body = response.read(2_000_001)
        if len(body) > 2_000_000:
            raise ValueError('Publisher response exceeds 2 MB')
        return body, response.headers.get_content_charset() or 'utf-8', response.headers.get_content_type()


class Article(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.parts, self.description, self.paragraphs = [], '', []
        self.paragraph, self.hidden = 0, 0

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag in ('script', 'style', 'noscript'):
            self.hidden += 1
        if tag == 'p':
            self.paragraph += 1
            self.paragraphs.append('')
        if tag == 'meta' and (attrs.get('property') == 'og:description' or attrs.get('name') == 'description'):
            self.description = attrs.get('content', '') or self.description

    def handle_endtag(self, tag):
        if tag in ('script', 'style', 'noscript'):
            self.hidden = max(0, self.hidden - 1)
        if tag == 'p':
            self.paragraph = max(0, self.paragraph - 1)

    def handle_data(self, text):
        if self.paragraph and not self.hidden:
            self.parts.append(text)
            self.paragraphs[-1] += text


def plain(text):
    return ' '.join(unescape(re.sub(r'<[^>]*>', ' ', text)).split())


def feed_candidates(body, publisher, topic, today):
    root = ET.fromstring(body)
    for entry in root.findall('.//item')[:40]:
        try:
            title = plain(entry.findtext('title') or '')
            published = parsedate_to_datetime(entry.findtext('pubDate')).date()
            url = canonical(entry.findtext('link') or '')
            description = plain(entry.findtext('description') or '')
            if not 0 <= (today - published).days <= 120 or not 10 <= len(title) <= 240 or SKIP.search(title + ' ' + description[:500]):
                continue
            yield {'title': title, 'published': published.isoformat(), 'url': url,
                   'publisher': publisher, 'topic': topic,
                   'description': description}
        except (TypeError, ValueError, OverflowError):
            continue


def enrich(candidate, fetcher=fetch):
    body, encoding, content_type = fetcher(candidate['url'])
    if content_type != 'text/html':
        raise ValueError('Article is not HTML')
    article = Article()
    article.feed(body.decode(encoding, errors='strict'))
    words = plain(' '.join(article.parts)).split()
    if len(words) < 150:
        raise ValueError('Article text too short to estimate reading time')
    description = candidate['description']
    if len(description.split()) < 12:
        description = plain(article.description)
    if len(description.split()) < 12:
        description = next((plain(p) for p in article.paragraphs if len(plain(p).split()) >= 20), '')
    if len(description.split()) < 12:
        raise ValueError('No usable publisher description')
    excerpt = ' '.join(description.split()[:24])
    if len(description.split()) > 24:
        excerpt = excerpt.rstrip('.,;:') + '…'
    return {key: candidate[key] for key in ('title', 'published', 'url', 'publisher', 'topic')} | {
        'id': 'feed-' + sha256(candidate['url'].encode()).hexdigest()[:16],
        'format': 'Publisher excerpt', 'summary': '“' + excerpt + '”',
        'why': 'Automatically selected from this research publisher’s feed for topic variety. This excerpt is the publisher’s description, not an independently reviewed recommendation.',
        'minutes': max(1, math.ceil(len(words) / 220)), 'timeBasis': 'estimate',
        'timeNote': 'Automatically estimated at 220 words per minute from page paragraphs; navigation or captions may be included. Videos and linked papers are excluded.',
    }


def choose(candidates, seen, fetcher=fetch, seen_titles=()):
    selected, urls, titles, counts = [], set(seen), {t.casefold() for t in seen_titles}, Counter()
    # Each feed gets one turn before a second pass; then enforce publisher cap.
    queues = [[c for c in candidates if c['topic'] == topic] for _, topic, _ in FEEDS]
    for rank in range(8):
        for queue in queues:
            if rank >= len(queue):
                continue
            candidate = queue[rank]
            title = candidate['title'].casefold()
            if candidate['url'] in urls or title in titles or counts[candidate['publisher']] >= 2:
                continue
            try:
                item = enrich(candidate, fetcher)
            except (OSError, ValueError, UnicodeError) as error:
                print(f"Skipping {candidate['url']}: {type(error).__name__}")
                continue
            selected.append(item)
            urls.add(item['url'])
            titles.add(title)
            counts[item['publisher']] += 1
            if len(selected) == 5:
                if len(counts) < 3:
                    raise ValueError('Need three distinct research publishers')
                return selected
    raise ValueError('Fewer than five new, reachable, diverse articles; existing shelf retained')


def replace_shelf(markup, items):
    updated, count = SHELF.subn(lambda _: detour_shelf(items), markup)
    if count != 1:
        raise ValueError(f'Expected exactly one shelf, found {count}')
    return updated


def validate_state(payload):
    date.fromisoformat(payload['updatedAt'])
    items = payload['items']
    if not 5 <= len(items) <= 10:
        raise ValueError('Shelf must contain five to ten items')
    ids, urls = set(), set()
    for item in items:
        for field in ('id', 'title', 'url', 'publisher', 'topic', 'format', 'summary', 'why', 'timeNote'):
            if not isinstance(item.get(field), str) or not item[field].strip():
                raise ValueError(f'Missing shelf field: {field}')
        link = urlsplit(item['url'])
        if link.scheme != 'https' or not link.hostname or link.username or link.password:
            raise ValueError('Invalid shelf link')
        if item['id'] in ids or item['url'].rstrip('/') in urls:
            raise ValueError('Duplicate shelf item')
        ids.add(item['id'])
        urls.add(item['url'].rstrip('/'))
        if type(item.get('minutes')) is not int or not 1 <= item['minutes'] <= 180 or item.get('timeBasis') not in ('publisher', 'estimate'):
            raise ValueError('Invalid reading time')
        published = item.get('published')
        if published:
            date.fromisoformat(published + '-01' if len(published) == 7 else published)
    if not isinstance(payload.get('seenUrls', []), list) or any(not isinstance(url, str) for url in payload.get('seenUrls', [])):
        raise ValueError('Invalid reading history')


def refresh(root, today, force=False, fetcher=fetch):
    path = root / 'assets/detour-reads.json'
    previous = json.loads(path.read_text(encoding='utf-8'))
    validate_state(previous)
    elapsed = (today - date.fromisoformat(previous['updatedAt'])).days
    if elapsed < 0:
        raise ValueError('Shelf update date is in the future')
    if not force and elapsed < 14:
        print('Not due: keeping existing shelf')
        return False
    seen = set(previous.get('seenUrls', [])) | {i['url'].rstrip('/') for i in previous['items']}
    candidates = []
    for publisher, topic, url in FEEDS:
        try:
            body, _, _ = fetcher(url)
            candidates.extend(feed_candidates(body, publisher, topic, today))
        except (OSError, ValueError, ET.ParseError) as error:
            print(f'Feed unavailable: {publisher}/{topic}: {type(error).__name__}')
    selected = choose(candidates, seen, fetcher, [i['title'] for i in previous['items']])
    items = selected + previous['items'][:5]
    payload = {'updatedAt': today.isoformat(), 'selectionMode': 'automatic-publisher-excerpts',
               'items': items, 'seenUrls': sorted(seen | {i['url'] for i in selected})}
    validate_state(payload)
    index = root / 'index.html'
    markup = replace_shelf(index.read_text(encoding='utf-8'), items)
    # Every network/validation operation finishes before either file changes.
    path.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    index.write_text(markup, encoding='utf-8')
    print('Selected five new articles; kept five prior picks for shuffle')
    return True


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--root', type=Path, default=Path('.'))
    parser.add_argument('--force', action='store_true', help='Refresh before 14 days, still requiring five new picks')
    args = parser.parse_args()
    refresh(args.root, datetime.now(timezone.utc).date(), args.force)
