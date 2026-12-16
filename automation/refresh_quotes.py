"""Recheck manually reviewed quote evidence; rotate a finite reserve fortnightly."""
import argparse
import datetime as dt
import html
import json
import os
from pathlib import Path
import re
import tempfile
import unicodedata
import urllib.request
from urllib.parse import urlsplit

ALLOWED_HOSTS = {'news.mit.edu', 'www.amacad.org', 'www.cs.virginia.edu', 'www.w3.org', 'www.kcl.ac.uk', 'rss.onlinelibrary.wiley.com', 'www.nobelprize.org', 'www.gutenberg.org', 'gutenberg.org', 'www.poetryfoundation.org', 'www.loc.gov', 'www.archives.gov'}
ALLOWED_HOSTS.update({'calteches.library.caltech.edu', 'colinallen.dnsalias.org', 'www.fourmilab.ch', 'www.pasteur.fr', 'www.mariecurie.org.uk', 'www.yahoo.com', 'www.vassar.edu', 'perimeterinstitute.ca', 'www.janegoodall.org.uk', 'imstat.org', 'quoteinvestigator.com', 'www.inf.fu-berlin.de', 'ntrs.nasa.gov', 'deming.org', 'www.newtonproject.ox.ac.uk', 'www.some.ox.ac.uk', 'cwfn.uoguelph.ca'})
LIMIT = 2_000_000

def normalized(value):
    return ''.join(c for c in unicodedata.normalize('NFKC', html.unescape(value)).casefold() if c.isalnum())

def safe_url(url):
    p = urlsplit(url)
    if p.scheme != 'https' or p.hostname not in ALLOWED_HOSTS or p.username or p.password or p.port not in (None, 443):
        raise ValueError('Source URL outside the reviewed HTTPS host allowlist')
    return url

class RedirectGuard(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        safe_url(newurl)
        return super().redirect_request(req, fp, code, msg, headers, newurl)

def fetch(url):
    request = urllib.request.Request(safe_url(url), headers={'User-Agent': 'CareerProfileQuoteEvidence/1.0'})
    with urllib.request.build_opener(RedirectGuard()).open(request, timeout=10) as response:
        safe_url(response.url)
        if 'text/html' not in response.headers.get('Content-Type', ''):
            raise ValueError('Source is not HTML')
        data = response.read(LIMIT + 1)
        if len(data) > LIMIT:
            raise ValueError('Source exceeds byte limit')
        return data.decode(response.headers.get_content_charset() or 'utf-8', errors='replace')

def valid_item(item):
    if not isinstance(item, dict) or any(not isinstance(item.get(k), str) or not item[k].strip() for k in ('id', 'text', 'author', 'source')):
        raise ValueError('Invalid quote item')
    if len(item['text']) > 300 or any(len(item[k]) > 2048 for k in ('id', 'author', 'source')):
        raise ValueError('Quote fields exceed size limits')
    safe_url(item['source'])

def validate(state):
    if not isinstance(state, dict) or type(state.get('edition')) is not int or state['edition'] < 1:
        raise ValueError('Invalid edition')
    stamp = dt.datetime.fromisoformat(state['updatedAt'].replace('Z', '+00:00'))
    if stamp.tzinfo is None:
        raise ValueError('updatedAt must include timezone')
    items, seen = state['items'], state['seenIds']
    if not isinstance(items, list) or len(items) != 16 or not isinstance(seen, list) or any(not isinstance(i, str) for i in seen) or len(seen) > 10000 or any(len(i) > 2048 for i in seen) or len(set(seen)) != len(seen):
        raise ValueError('Invalid edition state')
    for item in items:
        valid_item(item)
    ids = [i['id'] for i in items]
    if len(set(ids)) != 16 or not set(ids).issubset(seen):
        raise ValueError('Missing or duplicate quote history')
    return stamp

def refresh(state, candidates, now, loader=fetch, force=False):
    stamp = validate(state)
    if now < stamp:
        raise ValueError('Edition timestamp is in the future')
    if not force and now.date() - stamp.date() < dt.timedelta(days=14):
        return state, 'Edition is not yet due.'
    if not isinstance(candidates, list) or len(candidates) > 100:
        raise ValueError('Catalog must contain at most 100 reviewed candidates')
    catalog_ids, catalog_texts = set(), set()
    for item in candidates:
        valid_item(item)
        if item['id'] in catalog_ids or normalized(item['text']) in catalog_texts:
            raise ValueError('Duplicate catalog ID or quote text')
        catalog_ids.add(item['id'])
        catalog_texts.add(normalized(item['text']))
    selected, ids = [], set(state['seenIds'])
    cache, authors = {}, set()
    unseen = [i for i in candidates if i['id'] not in ids]
    if not unseen:
        return state, 'Reviewed candidate pool exhausted; retaining the current edition.'
    for item in unseen:
        evidence = item.get('evidenceText')
        if not isinstance(evidence, str) or not evidence.strip() or len(evidence.split()) > 25 or normalized(evidence) != normalized(item['text']):
            raise ValueError('Evidence must match the displayed quotation and contain at most 25 words')
        if normalized(item['author']) in authors:
            continue
        try:
            if item['source'] not in cache:
                if len(cache) >= 16:
                    break
                cache[item['source']] = None
                cache[item['source']] = loader(item['source'])
            page = cache[item['source']]
            if page is None:
                continue
            page = re.sub(r'<(script|style|noscript)\b[^>]*>.*?</\1\s*>', ' ', page, flags=re.I | re.S)
            page = re.sub(r'<[^>]+>', ' ', page)
            if normalized(evidence) not in normalized(page) or normalized(item.get('authorEvidence', item['author'])) not in normalized(page):
                continue
        except (OSError, ValueError) as exc:
            print(f"Evidence unavailable for {item['id']}: {exc}")
            continue
        selected.append({k: item[k] for k in ('id', 'text', 'author', 'source')})
        ids.add(item['id'])
        authors.add(normalized(item['author']))
        if len(selected) == 4:
            break
    if not selected:
        return state, 'Sources unavailable or evidence mismatched; no unseen candidates passed checks; retaining the current edition.'
    result = dict(state, updatedAt=now.isoformat(), edition=state['edition'] + 1, items=[{k: i[k] for k in ('id', 'text', 'author', 'source')} for i in state['items'][len(selected):]] + selected, seenIds=state['seenIds'] + [i['id'] for i in selected])
    return result, f'Rechecked {len(selected)} manually reviewed quotations; edition advanced.'

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--root', type=Path, default=Path(__file__).resolve().parents[1])
    parser.add_argument('--force', action='store_true')
    parser.add_argument('--check', action='store_true', help='Check without writing')
    args = parser.parse_args()
    path = args.root / 'assets/quotes.json'
    state = json.loads(path.read_text(encoding='utf-8-sig'))
    candidates = json.loads((args.root / 'automation/quote-candidates.json').read_text(encoding='utf-8-sig'))
    result, message = refresh(state, candidates, dt.datetime.now(dt.timezone.utc), force=args.force)
    print(message)
    remaining = sum(item['id'] not in result['seenIds'] for item in candidates)
    if remaining < 8:
        print(f'::warning::Reviewed quote reserve has {remaining} unseen entries; replenish it before it runs out.')
    if os.environ.get('GITHUB_STEP_SUMMARY'):
        with open(os.environ['GITHUB_STEP_SUMMARY'], 'a', encoding='utf-8') as summary:
            summary.write('### Quote refresh\n' + message + '\n')
    if not args.check and result is not state:
        temporary = None
        try:
            with tempfile.NamedTemporaryFile(mode='w', encoding='utf-8', dir=path.parent, delete=False) as f:
                temporary = f.name
                json.dump(result, f, ensure_ascii=False, indent=2)
                f.write('\n')
            os.replace(temporary, path)
        finally:
            if temporary and os.path.exists(temporary):
                os.unlink(temporary)

if __name__ == '__main__':
    main()
