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

// The first move of the shortest way to C from any legal board. A disk that is
// already on its target stays there. Any other disk has to move to it, so all
// smaller disks must gather on the third peg first.
export function nextMove(pegs) {
  let target = 2;
  let move = null;
  for (let disk = pegs.flat().length; disk > 0; disk--) {
    const from = pegs.findIndex(peg => peg.includes(disk));
    if (from === target) continue;
    move = { disk, from, to: target };
    target = 3 - from - target;
  }
  return move;
}

export function solveFrom(start) {
  const pegs = start.map(peg => peg.slice());
  const moves = [];
  for (let move = nextMove(pegs); move; move = nextMove(pegs)) {
    transfer(pegs, move.from, move.to);
    moves.push(move);
  }
  return moves;
}

// Steps through a list of moves on its own copy of a board.
function createPreview(pegs, steps) {
  const game = new Game(pegs.flat().length);
  game.pegs = pegs.map(peg => peg.slice());
  return {
    game,
    get step() {
      return game.history.length;
    },
    get total() {
      return steps.length;
    },
    get upcoming() {
      return steps[game.history.length];
    },
    next() {
      this.goTo(this.step + 1);
    },
    goTo(step) {
      const goal = Math.min(Math.max(step, 0), steps.length);
      while (this.step > goal) game.undo();
      while (this.step < goal) {
        const { from, to } = this.upcoming;
        game.choose(from);
        game.choose(to);
      }
    },
  };
}

export function createDemo(size) {
  return createPreview(new Game(size).pegs, solve(size, 0, 2, 1));
}

export function createHint(game) {
  return createPreview(game.pegs, solveFrom(game.pegs));
}
