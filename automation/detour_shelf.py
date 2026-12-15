"""Progressively enhanced, static reading shelf. Inputs are validated by the loader."""
import html
import json
from datetime import datetime


def _date(value):
    if not value:
        return 'date not listed'
    if len(value) == 7:
        return datetime.strptime(value, "%Y-%m").strftime("%B %Y")
    return datetime.strptime(value, "%Y-%m-%d").strftime("%b %d, %Y").replace(" 0", " ")


def _time(item):
    return ("~" if item["timeBasis"] == "estimate" else "") + str(item["minutes"]) + " min"


def detour_shelf(items):
    if not items:
        return ""
    esc = lambda value: html.escape(str(value), quote=True)
    first = items[0]
    books = []
    for index, item in enumerate(items[:5]):
        label = f'{item["title"]} - {item["publisher"]}, {_time(item)} {"estimated" if item["timeBasis"] == "estimate" else "publisher reading time"}. Opens in a new tab.'
        books.append(f'''<a class="detour-book detour-cover-{index}" href="{esc(item['url'])}" target="_blank" rel="noopener noreferrer" data-detour-index="{index}" aria-label="{esc(label)}" title="{esc(label)}"><span class="detour-book-topic">{esc(item['topic'])}</span><span class="detour-book-title">{esc(item['title'])}</span><span class="detour-book-time">{esc(_time(item))}</span></a>''')
    # Escape HTML-sensitive characters even inside this non-executable JSON block.
    payload = json.dumps(items, ensure_ascii=False).replace('&', '\\u0026').replace('<', '\\u003c').replace('>', '\\u003e').replace('\u2028', '\\u2028').replace('\u2029', '\\u2029')
    return f'''<link rel="stylesheet" href="/assets/detour-shelf.css?v=20261214-library1">
<section class="detour-library" aria-labelledby="detour-heading">
  <div class="detour-heading"><h2 id="detour-heading">Worth a Detour</h2><button class="detour-shuffle" type="button" hidden aria-label="Shuffle the bookshelf"><span class="detour-wheel" aria-hidden="true"><span></span></span><span>Shuffle</span></button></div>
  <p class="detour-intro">New picks every two weeks. Choose a book to read.</p>
  <nav class="detour-shelf" aria-label="Recommended reading">{''.join(books)}</nav>
  <div class="detour-preview">
    <a class="detour-preview-title" href="{esc(first['url'])}" target="_blank" rel="noopener noreferrer">{esc(first['title'])}</a>
    <p class="detour-preview-source">{esc(first['publisher'])} · {esc(_date(first['published']))} · {esc(first['format'])} · {esc(_time(first))} {'estimated' if first['timeBasis'] == 'estimate' else '(publisher)'}</p>
    <p class="detour-preview-summary">{esc(first['summary'])}</p>
    <details class="detour-more"><summary>Why this detour?</summary><p class="detour-preview-why">{esc(first['why'])}</p><p class="detour-preview-note">{esc(first['timeNote'])}</p><p class="detour-preview-date">Published {esc(_date(first['published']))}</p></details>
  </div>
  <p class="detour-status" role="status" aria-live="polite" aria-atomic="true"></p>
  <script type="application/json" class="detour-data">{payload}</script>
</section><script src="/assets/detour-shelf.js?v=20261214-library1" defer></script>'''
