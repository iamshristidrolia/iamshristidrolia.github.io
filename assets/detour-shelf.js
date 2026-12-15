(() => {
  'use strict';
  document.querySelectorAll('.detour-library').forEach(library => {
    if (library.dataset.ready) return;
    const items = JSON.parse(library.querySelector('.detour-data').textContent);
    const books = [...library.querySelectorAll('.detour-book')];
    const shuffle = library.querySelector('.detour-shuffle');
    const title = library.querySelector('.detour-preview-title');
    let offset = 0;
    let turns = 0;
    const set = (selector, value) => { library.querySelector(selector).textContent = value; };
    const readingTime = item => `${item.timeBasis === 'estimate' ? '~' : ''}${item.minutes} min`;
    const publishedDate = value => {
      if (!value) return 'date not listed';
      const [year, month, day] = value.split('-').map(Number);
      return new Date(Date.UTC(year, month - 1, day || 1)).toLocaleDateString('en-US', { timeZone: 'UTC', year: 'numeric', month: day ? 'short' : 'long', ...(day ? { day: 'numeric' } : {}) });
    };
    function preview(index) {
      const item = items[index];
      title.textContent = item.title;
      title.href = item.url;
      title.setAttribute('aria-label', `${item.title}. Opens in a new tab.`);
      set('.detour-preview-source', `${item.publisher} · ${publishedDate(item.published)} · ${item.format} · ${readingTime(item)} ${item.timeBasis === 'estimate' ? 'estimated' : '(publisher)'}`);
      set('.detour-preview-summary', item.summary);
      set('.detour-preview-why', item.why);
      set('.detour-preview-note', item.timeNote);
      set('.detour-preview-date', `Published ${publishedDate(item.published)}`);
      books.forEach(book => book.classList.toggle('is-current', Number(book.dataset.detourIndex) === index));
    }
    books.forEach(book => {
      const show = () => preview(Number(book.dataset.detourIndex));
      book.addEventListener('pointerenter', show);
      book.addEventListener('focus', show);
      book.addEventListener('pointerdown', () => { show(); book.classList.add('is-pulled'); });
      ['pointerup', 'pointercancel', 'pointerleave', 'blur'].forEach(event => book.addEventListener(event, () => book.classList.remove('is-pulled')));
    });
    shuffle.hidden = items.length <= books.length;
    shuffle.addEventListener('click', () => {
      // Advance through the pool so every selection gets a turn, with no duplicates.
      offset = (offset + books.length) % items.length;
      books.forEach((book, slot) => {
        const index = (offset + slot) % items.length;
        const item = items[index];
        book.dataset.detourIndex = String(index);
        book.href = item.url;
        const label = `${item.title} - ${item.publisher}, ${readingTime(item)} ${item.timeBasis === 'estimate' ? 'estimated' : 'publisher reading time'}. Opens in a new tab.`;
        book.setAttribute('aria-label', label);
        book.title = label;
        book.querySelector('.detour-book-topic').textContent = item.topic;
        book.querySelector('.detour-book-title').textContent = item.title;
        book.querySelector('.detour-book-time').textContent = readingTime(item);
        if (book.animate && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
          book.animate([
            { transform: 'translateY(-9px) rotateZ(-3deg)' },
            { transform: 'translateY(0) rotateZ(0)' }
          ], { duration: 300, delay: slot * 45, easing: 'ease-out' });
        }
      });
      turns += 1;
      library.querySelector('.detour-wheel').style.transform = `rotate(${turns * 135}deg)`;
      preview(offset);
      set('.detour-status', `Shelf shuffled. ${books.length} reads, starting with ${items[offset].title}.`);
    });
    preview(0);
    library.dataset.ready = 'true';
  });
})();
