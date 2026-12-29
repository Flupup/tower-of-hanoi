function checkSize(n, minimum) {
  if (!Number.isInteger(n) || n < minimum || n > 8) {
    throw new RangeError(`Expected ${minimum} to 8 disks`);
  }
}

export function solve(n, from, to, spare, moves = []) {
  checkSize(n, 0);
  if (n === 0) return moves;
  solve(n - 1, from, spare, to, moves);
  moves.push({ disk: n, from, to });
  solve(n - 1, spare, to, from, moves);
  return moves;
}

// The last entry of each stack is the only disk that can move.
function transfer(pegs, from, to) {
  const disk = pegs[from].at(-1);
  const top = pegs[to].at(-1);
  if (!disk || (top && top <= disk)) return null;
  pegs[to].push(pegs[from].pop());
  return { disk, from, to };
}

export class Game {
  constructor(size = 4) {
    this.reset(size);
  }

  reset(size = this.size) {
    checkSize(size, 1);
    this.size = size;
    this.pegs = [Array.from({ length: size }, (_, i) => size - i), [], []];
    this.history = [];
    this.selected = null;
  }

  get minimum() {
    return 2 ** this.size - 1;
  }

  get won() {
    return this.pegs[2].length === this.size;
  }

  cancel() {
    this.selected = null;
    return 'cancelled';
  }

  choose(peg) {
    if (!Number.isInteger(peg) || !this.pegs[peg]) throw new RangeError('Invalid peg');
    if (this.won) return;
    if (this.selected === peg) return this.cancel();
    if (this.selected === null) {
      if (!this.pegs[peg].length) return 'empty';
      this.selected = peg;
      return 'selected';
    }

    const move = transfer(this.pegs, this.selected, peg);
    if (!move) return 'blocked';
    this.history.push(move);
    this.selected = null;
    return 'moved';
  }

  undo() {
    const move = this.history.pop();
    if (move) transfer(this.pegs, move.to, move.from);
    this.cancel();
  }
}

export function createDemo(size) {
  const game = new Game(size);
  const steps = solve(size, 0, 2, 1);
  return {
    game,
    get upcoming() {
      return steps[game.history.length];
    },
    next() {
      const step = this.upcoming;
      if (!step) return;
      game.choose(step.from);
      game.choose(step.to);
    },
  };
}
