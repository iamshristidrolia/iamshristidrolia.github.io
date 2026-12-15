(() => {
  const root = document.querySelector('.kernel-break');
  if (!root) return;
  const q = selector => root.querySelector(selector);
  const open = q('#kernel-game-open');
  const game = q('#kernel-game');
  const tiles = q('#kernel-game-tiles');
  const result = q('#kernel-game-result');
  const line = d => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>`;
  const dot = (x, y, filled = true) => `<circle cx="${x}" cy="${y}" r="6" fill="${filled ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2"/>`;
  const label = value => `<text x="75" y="47" text-anchor="middle" fill="currentColor" font-family="sans-serif" font-size="22">${value}</text>`;
  const dots = n => Array.from({ length: n }, (_, j) => dot(45 + (j % 3) * 30, 25 + Math.floor(j / 3) * 28)).join('');
  const puzzles = [
    { prompt: 'Which path has a gap between the dot and the flag?', answer: 2, hint: 'Trace the whole route; bends are fine, gaps are not.', explanation: 'C stops before the vertical segment begins. The other routes stay connected.', art: ['M20 40H45V20H85V57H125','M20 40H55V60H95V30H125V57','M20 40H58V20H95 M95 39V57H125','M20 40H40V58H70V23H110V57H125'].map(d => dot(16,40) + line(d) + line('M127 60V23l14 6-14 7')), descriptions: ['Continuous bent route','Continuous bent route','Horizontal segment ends at (95,20), vertical begins at (95,39)','Continuous bent route'] },
    { prompt: 'Which outline is open rather than a closed loop?', answer: 1, hint: 'Look for two ends that never meet.', explanation: 'B is missing its left edge. The other outlines close completely.', art: [line('M35 22H105V59H35Z'),line('M35 22H105V59H35'),line('M75 12L115 65H35Z'),line('M75 10L120 40L75 70L30 40Z')], descriptions: ['Closed rectangle','Rectangle with left edge missing','Closed triangle','Closed diamond'] },
    { prompt: 'Which design is NOT symmetric across its dashed vertical line?', answer: 3, hint: 'Imagine folding each tile along the dashed line.', explanation: 'D has a high dot on the left and a low dot on the right, so they would not overlap.', art: [0,1,2,3].map(i => '<path d="M75 7V73" stroke="currentColor" stroke-dasharray="3 4" opacity=".4"/>' + (i === 3 ? dot(48,23)+dot(102,57) : dot(48,22+i*14)+dot(102,22+i*14))), descriptions: ['Dots at equal heights on each side','Dots at equal heights on each side','Dots at equal heights on each side','Left dot high and right dot low'] },
    { prompt: 'Which tile has an odd number of dots?', answer: 0, hint: 'Pair the dots. An odd total leaves one unpaired.', explanation: 'A has five dots. B, C and D have two, four and six.', art: [5,2,4,6].map(dots), descriptions: ['Five dots','Two dots','Four dots','Six dots'] },
    { prompt: 'Which arrow points down?', answer: 1, hint: 'Follow the shaft toward the arrowhead.', explanation: 'B points down; A points right, C points up and D points left.', art: [0,90,270,180].map(deg => `<g transform="rotate(${deg} 75 40)">${line('M35 40H115M95 20L115 40L95 60')}</g>`), descriptions: ['Right arrow','Down arrow','Up arrow','Left arrow'] },
    { prompt: 'Which sequence does NOT increase by two each step?', answer: 2, hint: 'Compare both jumps in each sequence.', explanation: 'C goes from 4 to 6 to 9: the last jump is three. Every other jump is two.', art: ['1  3  5','2  4  6','4  6  9','5  7  9'].map(label), descriptions: ['1, 3, 5','2, 4, 6','4, 6, 9','5, 7, 9'] },
    { prompt: 'Which tile has exactly three filled dots?', answer: 3, hint: 'Count solid dots only; hollow dots do not count.', explanation: 'D has three solid dots and one hollow dot. A, B and C have one, two and four solid dots.', art: [1,2,4,3].map(n => [0,1,2,3].map(j => dot(30+j*30,40,j<n)).join('')), descriptions: ['One solid and three hollow dots','Two solid and two hollow dots','Four solid dots','Three solid and one hollow dot'] },
    { prompt: 'Which pair of letters are mirror images across the dashed line?', answer: 0, hint: 'A mirror reverses left and right, not top and bottom.', explanation: 'A has a normal F and a horizontally reversed F, facing across the mirror.', art: [0,1,2,3].map(i => '<path d="M75 7V73" stroke="currentColor" stroke-dasharray="3 4" opacity=".4"/>' + line('M30 61V19H55M30 38H50') + [line('M120 61V19H95M120 38H100'),line('M95 61V19H120M95 38H115'),line('M120 19V61H95M120 42H100'),line('M95 19V61H120M95 42H115')][i]), descriptions: ['F and horizontally reversed F','Two upright Fs','F and rotated F','F and vertically flipped F'] },
    { prompt: 'Which tile has its dot outside the rectangle?', answer: 2, hint: 'Compare the dot with all four edges of the box.', explanation: 'C places its dot to the right of the rectangle. The other dots sit inside.', art: [[55,35],[90,50],[126,40],[75,25]].map(([x,y]) => line('M35 15H110V65H35Z')+dot(x,y)), descriptions: ['Dot inside near left','Dot inside near right','Dot outside to the right','Dot inside near top'] },
    { prompt: 'Which polygon has five sides?', answer: 1, hint: 'Count each straight edge once around the shape.', explanation: 'B is a pentagon with five edges. A has three, C has four and D has six.', art: ['M75 10L115 65H35Z','M75 8L116 32L101 69H49L34 32Z','M40 15H110V65H40Z','M50 10H100L120 40L100 70H50L30 40Z'].map(line), descriptions: ['Triangle, three sides','Pentagon, five sides','Rectangle, four sides','Hexagon, six sides'] },
    { prompt: 'Which pair of lines is parallel?', answer: 3, hint: 'Parallel straight lines keep the same distance and never meet, even if extended.', explanation: 'D has two horizontal lines that stay equally far apart. The other pairs converge or cross.', art: ['M35 15L115 65M35 65L115 15','M35 15L75 65M115 15L75 65','M35 25H115M35 60L115 40','M35 25H115M35 55H115'].map(line), descriptions: ['Crossing diagonal lines','Two lines meeting at the bottom','Horizontal line and converging sloped line','Two separate horizontal lines'] },
    { prompt: 'Which tile alternates solid and hollow dots all the way across?', answer: 0, hint: 'Each neighboring pair must contain one solid and one hollow dot.', explanation: 'A goes solid, hollow, solid, hollow. Every other tile repeats a fill in neighboring dots.', art: [[1,0,1,0],[1,1,0,1],[0,1,1,0],[1,0,0,1]].map(values => values.map((v,j) => dot(30+j*30,40,v)).join('')), descriptions: ['Solid, hollow, solid, hollow','Solid, solid, hollow, solid','Hollow, solid, solid, hollow','Solid, hollow, hollow, solid'] }
  ];
  let queue = [];
  let current;
  let position = 0;
  function advance() {
    if (!queue.length) {
      queue = puzzles.map((_, index) => index);
      for (let i = queue.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [queue[i], queue[j]] = [queue[j], queue[i]];
      }
      // A fresh shuffled set never starts with the puzzle just completed.
      if (queue[0] === current) [queue[0], queue[1]] = [queue[1], queue[0]];
      position = 0;
    }
    current = queue.shift();
    position++;
    render();
  }
  function render() {
    const puzzle = puzzles[current];
    q('#kernel-game-prompt').textContent = `Puzzle ${position} of 12 · ${puzzle.prompt}`;
    tiles.innerHTML = puzzle.art.map((art, index) => `<button type="button" data-choice="${index}" aria-pressed="false"><svg viewBox="0 0 150 80" role="img" aria-label="${puzzle.descriptions[index]}">${art}</svg><span>Tile ${'ABCD'[index]}</span></button>`).join('');
    result.textContent = 'Choose a tile. No timer, no scorekeeping.';
  }
  open.hidden = false;
  open.addEventListener('click', () => {
    game.hidden = false;
    open.hidden = true;
    open.setAttribute('aria-expanded', 'true');
    if (current === undefined) advance(); else render();
    tiles.querySelector('button').focus();
  });
  tiles.addEventListener('click', event => {
    const button = event.target.closest('button[data-choice]');
    if (!button || !tiles.contains(button)) return;
    const puzzle = puzzles[current];
    tiles.querySelectorAll('button').forEach(tile => tile.setAttribute('aria-pressed', String(tile === button)));
    result.textContent = Number(button.dataset.choice) === puzzle.answer
      ? `You found it. ${puzzle.explanation}` : `Not this one. ${puzzle.hint}`;
  });
  q('#kernel-game-next').addEventListener('click', () => {
    advance();
    tiles.querySelector('button').focus();
  });
  q('#kernel-game-close').addEventListener('click', () => {
    game.hidden = true;
    open.hidden = false;
    open.setAttribute('aria-expanded', 'false');
    open.focus();
  });
})();
