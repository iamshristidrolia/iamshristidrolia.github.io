// Shuffle without replacement. Persist only quote positions, never visitor data.
export function createQuoteDeck(size, {storage, random = Math.random, key = 'portfolio-quotes-v2', version = 1} = {}) {
  let remaining = [], last = -1;
  try {
    const saved = JSON.parse(storage?.getItem(key) || 'null');
    if (saved?.version === version && saved?.size === size && Number.isInteger(saved.last) && saved.last >= 0 && saved.last < size
        && Array.isArray(saved.remaining) && new Set(saved.remaining).size === saved.remaining.length
        && saved.remaining.every(n => Number.isInteger(n) && n >= 0 && n < size && n !== saved.last)) {
      ({remaining, last} = saved);
    }
  } catch { /* Storage may be blocked; the in-memory deck still works. */ }
  return () => {
    if (!remaining.length) {
      remaining = Array.from({length: size}, (_, i) => i);
      for (let i = size - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [remaining[i], remaining[j]] = [remaining[j], remaining[i]];
      }
      if (size > 1 && remaining[size - 1] === last) {
        [remaining[0], remaining[size - 1]] = [remaining[size - 1], remaining[0]];
      }
    }
    last = remaining.pop();
    try { storage?.setItem(key, JSON.stringify({version, size, remaining, last})); } catch { /* Optional persistence. */ }
    return last;
  };
}
