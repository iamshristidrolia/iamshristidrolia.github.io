(() => {
  const root = document.querySelector('.kernel-break');
  if (!root) return;
  const q = selector => root.querySelector(selector);
  const open = q('#kernel-game-open');
  const game = q('#kernel-game');
  const tiles = q('#kernel-game-tiles');
  const result = q('#kernel-game-result');
  let round = 0;
  const answers = [2, 1];
  // Alternate routes keep the first puzzle about connectivity, not identical outlines.
  const paths = ['M20 40H45V20H85V57H125', 'M20 40H55V60H95V30H125V57', 'M20 40H58V20H95 M95 39V57H125', 'M20 40H40V58H70V23H110V57H125'];
  function drawing(index) {
    const label = 'ABCD'[index];
    if (round === 0) {
      return `<svg viewBox="0 0 150 80" role="img" aria-label="Path ${label}: ${index === 2 ? 'the upper segment ends at y20; the lower segment begins at y39' : 'a continuous route from the starting dot to the flag'}"><circle cx="16" cy="40" r="5" fill="currentColor"/><path d="${paths[index]}" fill="none" stroke="currentColor" stroke-width="4" stroke-linejoin="round"/><path d="M127 60V23l14 6-14 7" fill="none" stroke="currentColor" stroke-width="3"/></svg>`;
    }
    return `<svg viewBox="0 0 150 80" role="img" aria-label="Shape ${label}: ${index === 1 ? 'three joined sides with the left side missing' : 'four joined sides'}"><path d="M35 22H105V59H35${index === 1 ? '' : 'Z'}" fill="none" stroke="currentColor" stroke-width="4" stroke-linejoin="round" transform="rotate(${index * 15} 75 40)"/></svg>`;
  }
  function render() {
    q('#kernel-game-prompt').textContent = round === 0 ? 'Which path won’t get Kernel to the flag?' : 'Which shape has an open end?';
    tiles.innerHTML = [0, 1, 2, 3].map(index => `<button type="button" data-choice="${index}" aria-pressed="false">${drawing(index)}<span>Tile ${'ABCD'[index]}</span></button>`).join('');
    result.textContent = 'Choose a tile. No timer, no scorekeeping.';
  }
  open.hidden = false;
  open.addEventListener('click', () => {
    game.hidden = false;
    open.hidden = true;
    open.setAttribute('aria-expanded', 'true');
    render();
    tiles.querySelector('button').focus();
  });
  tiles.addEventListener('click', event => {
    const button = event.target.closest('button[data-choice]');
    if (!button || !tiles.contains(button)) return;
    tiles.querySelectorAll('button').forEach(tile => tile.setAttribute('aria-pressed', String(tile === button)));
    result.textContent = Number(button.dataset.choice) === answers[round]
      ? (round === 0 ? 'You found it. Tile C has a missing connection. Kernel approves.' : 'Exactly. Tile B never closes the loop.')
      : 'Not this one. Follow the line and look for the gap.';
  });
  q('#kernel-game-next').addEventListener('click', () => {
    round = 1 - round;
    render();
    tiles.querySelector('button').focus();
  });
  q('#kernel-game-close').addEventListener('click', () => {
    game.hidden = true;
    open.hidden = false;
    open.setAttribute('aria-expanded', 'false');
    open.focus();
  });
})();
