import { Game, createDemo } from './engine.js';

const byId = id => document.getElementById(id);
const pegs = [...document.querySelectorAll('.peg')];
const board = document.querySelector('.board');
const names = 'ABC';
const player = new Game();
const start = 'Move all disks from A\u00a0to\u00a0C. Choose a peg to start.';
const cancelled = 'Selection cleared. Choose a peg to pick up a disk.';
const motion = matchMedia('(prefers-reduced-motion: no-preference)');
let message = start;
let demo = null;
let timer = null;

function describeMove({ game, upcoming }) {
  const { disk, from, to } = game.history.at(-1);
  const move = `Move disk ${disk} from ${names[from]} to ${names[to]}`;
  if (game.won) return move + ' to finish the stack!';
  if (disk === game.size) return move + ' to start the final stack.';
  if (upcoming.from === from) return move + ` to uncover disk ${upcoming.disk}.`;
  if (upcoming.to === from && !game.pegs[from].length) {
    return move + ` to clear ${names[from]} for disk ${upcoming.disk}.`;
  }
  return move + '.';
}

function phase(game) {
  const step = game.history.length;
  const middle = (game.minimum + 1) / 2;
  const smaller = game.size === 3 ? 'two' : game.size - 1;
  if (step < middle) return `Steps 1–${middle - 1} · Move the top ${smaller} disks to B`;
  if (step === middle) return `Step ${middle} · Move the largest disk to C`;
  return `Steps ${middle + 1}–${game.minimum} · Rebuild the stack on C`;
}

function drawBoard(game, move) {
  const origin = move && motion.matches
    ? pegs[move.from].querySelector('.disk:last-child').getBoundingClientRect()
    : null;
  board.style.setProperty('--size', game.size);
  pegs.forEach((button, i) => {
    const disks = game.pegs[i];
    const contents = disks.length ? `bottom to top, ${disks.join(', ')}` : 'empty';
    button.disabled = Boolean(demo) || game.won;
    button.setAttribute('aria-label', `Peg ${names[i]}${i === 2 ? ', goal' : ''}, ${contents}`);
    button.setAttribute('aria-pressed', game.selected === i);
    const stack = button.querySelector('.stack');
    stack.replaceChildren(...disks.map(disk => {
      const piece = document.createElement('span');
      piece.className = 'disk';
      piece.dataset.disk = disk;
      piece.style.setProperty('--disk', disk);
      piece.textContent = disk;
      return piece;
    }));
  });

  if (origin) {
    const piece = pegs[move.to].querySelector('.disk:last-child');
    const target = piece.getBoundingClientRect();
    const dx = origin.left - target.left;
    const lift = board.getBoundingClientRect().top + 14 - target.top;
    piece.animate([
      { transform: `translate(${dx}px, ${origin.top - target.top}px)` },
      { transform: `translate(${dx}px, ${lift}px)`, offset: 0.3 },
      { transform: `translate(0, ${lift}px)`, offset: 0.7 },
      { transform: 'none' },
    ], { duration: 360, easing: 'ease-in-out' });
  }
}

function render(move) {
  const game = demo?.game ?? player;
  const count = game.history.length;
  drawBoard(game, move);

  if (demo) {
    byId('step').textContent = `Step ${count} of ${game.minimum}`;
    byId('phase').textContent = phase(game);
    byId('message').textContent = count ? describeMove(demo) : 'Start with all disks on A.';
    byId('play').disabled = game.won;
    byId('next').disabled = game.won || timer !== null;
  } else {
    byId('moves').textContent = count;
    byId('minimum').textContent = game.minimum;
    byId('undo').disabled = count === 0;
    byId('message').textContent = game.won
      ? `You won in ${count} moves! The minimum is ${game.minimum}.` : message;
  }
}

pegs.forEach((button, i) => button.addEventListener('click', () => {
  const result = player.choose(i);
  const top = player.pegs[player.selected]?.at(-1);
  const last = player.history.at(-1);
  switch (result) {
    case 'selected': message = `Disk ${top} selected on ${names[i]}. Choose a destination.`; break;
    case 'cancelled': message = cancelled; break;
    case 'empty': message = `Peg ${names[i]} is empty. Choose a peg with a disk.`; break;
    case 'blocked': message = `Disk ${top} is too large to go on disk ${player.pegs[i].at(-1)}.`; break;
    case 'moved': message = `Moved disk ${last.disk} from ${names[last.from]} to ${names[i]}.`; break;
  }
  render(result === 'moved' ? last : null);
  if (player.won) byId('undo').focus();
}));

document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !demo && player.selected !== null) {
    player.cancel();
    message = cancelled;
    render();
  }
});

byId('undo').addEventListener('click', () => {
  const last = player.history.at(-1);
  player.undo();
  message = `Returned disk ${last.disk} to ${names[last.from]}.`;
  render({ from: last.to, to: last.from });
  if (!player.history.length) pegs[last.from].focus();
});

function reset() {
  player.reset(Number(byId('size').value));
  message = start;
  render();
}

byId('size').addEventListener('change', reset);
byId('reset').addEventListener('click', reset);

function setPlaying(playing) {
  clearInterval(timer);
  timer = playing ? setInterval(advance, 1400) : null;
  byId('play').querySelector('span').textContent = playing ? 'Pause' : 'Play';
  byId('play').querySelector('path').setAttribute('d',
    playing ? 'M6 4h3v16H6zM15 4h3v16h-3z' : 'm6 4 13 8-13 8Z');
  byId('next').disabled = playing;
}

function advance() {
  const controlsFocused = byId('playback').contains(document.activeElement);
  demo.next();
  if (demo.game.won) setPlaying(false);
  render(demo.game.history.at(-1));
  if (demo.game.won && controlsFocused) byId('exit').focus();
}

function switchMode(nextDemo) {
  setPlaying(false);
  demo = nextDemo;
  const watching = Boolean(demo);
  byId('manual').disabled = watching;
  byId('manual').hidden = watching;
  byId('score').hidden = watching;
  byId('playback').hidden = !watching;
  byId('step').hidden = !watching;
  byId('phase').hidden = !watching;
  render();
  byId(watching ? 'play' : 'watch').focus();
}

byId('watch').addEventListener('click', () => switchMode(createDemo(player.size)));
byId('play').addEventListener('click', () => setPlaying(timer === null));
byId('next').addEventListener('click', advance);
byId('exit').addEventListener('click', () => switchMode(null));

byId('size').value = player.size;
render();
