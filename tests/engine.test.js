import test from 'node:test';
import assert from 'node:assert/strict';
import { Game, createDemo, createHint, nextMove, solve, solveFrom } from '../docs/engine.js';

const [A, B, C] = [0, 1, 2];

test('the empty transfer does nothing and the peg roles can change', () => {
  assert.deepEqual(solve(0, A, C, B), []);
  assert.deepEqual(solve(2, B, A, C), [
    { disk: 1, from: B, to: C },
    { disk: 2, from: B, to: A },
    { disk: 1, from: C, to: A },
  ]);
});

for (let n = 1; n <= 8; n++) {
  test(`an optimal ${n}-disk solution preserves every disk at each step`, () => {
    const moves = solve(n, A, C, B);
    const disks = Array.from({ length: n }, (_, i) => i + 1);
    const tower = disks.toReversed();
    const board = [tower.slice(), [], []];
    const game = new Game(n);
    assert.equal(moves.length, 2 ** n - 1);
    assert.equal(game.minimum, moves.length);

    for (const [i, { disk, from, to }] of moves.entries()) {
      assert.notEqual(from, to);
      assert.equal(board[from].at(-1), disk);
      assert.ok(!board[to].length || board[to].at(-1) > disk);
      board[to].push(board[from].pop());
      assert.deepEqual(board.flat().sort((a, b) => a - b), disks);
      for (const peg of board) {
        assert.ok(peg.every((d, j) => !j || peg[j - 1] > d));
      }

      game.choose(from);
      game.choose(to);
      assert.deepEqual(game.pegs, board);
      assert.equal(game.history.length, i + 1);
      assert.equal(game.won, i + 1 === moves.length);
    }
    assert.deepEqual(game.pegs, [[], [], tower]);
    assert.deepEqual(game.history, moves);
  });
}

test('empty sources, repeat selection and explicit cancellation leave no trace', () => {
  const game = new Game();
  assert.equal(game.size, 4);
  assert.equal(game.choose(B), 'empty');
  assert.equal(game.selected, null);
  game.choose(A);
  assert.equal(game.selected, A);
  assert.equal(game.choose(A), 'cancelled');
  assert.equal(game.selected, null);
  game.choose(A);
  game.cancel();
  assert.deepEqual(game, new Game(4));
});

test('a blocked move keeps the source selected so the player can retry', () => {
  const game = new Game(3);
  game.choose(A);
  game.choose(C);
  game.choose(A);
  const before = structuredClone({ ...game });
  assert.equal(game.choose(C), 'blocked');
  assert.deepEqual({ ...game }, before);
  game.choose(B);
  assert.deepEqual(game.pegs, [[3], [2], [1]]);
  assert.equal(game.history.length, 2);
  assert.equal(game.selected, null);
});

test('undo reverses only successful moves and reset starts a clean game', () => {
  const game = new Game(5);
  game.undo();
  assert.deepEqual(game, new Game(5));
  game.choose(A);
  game.choose(B);
  game.choose(A);
  game.undo();
  assert.deepEqual(game, new Game(5));
  game.choose(A);
  game.choose(C);
  game.choose(C);
  game.reset();
  assert.deepEqual(game, new Game(5));
  game.reset(8);
  assert.deepEqual(game, new Game(8));
});

test('winning freezes the board until undo reopens play', () => {
  const game = new Game(3);
  for (const { from, to } of solve(3, A, C, B)) {
    game.choose(from);
    game.choose(to);
  }
  game.choose(C);
  game.choose(A);
  assert.equal(game.won, true);
  assert.equal(game.selected, null);
  game.undo();
  assert.equal(game.won, false);
  assert.equal(game.history.length, 6);
  assert.deepEqual(game.pegs, [[1], [], [3, 2]]);
  game.choose(A);
  game.choose(C);
  assert.equal(game.won, true);
});

test('a detour adds to the winning count without changing the minimum', () => {
  const game = new Game(3);
  for (const peg of [A, B, B, A]) game.choose(peg);
  for (const { from, to } of solve(3, A, C, B)) {
    game.choose(from);
    game.choose(to);
  }
  assert.ok(game.won);
  assert.equal(game.history.length, 9);
  assert.equal(game.minimum, 7);
});

test('a demo starts fresh, stops at the end and leaves the player untouched', () => {
  const player = new Game(8);
  player.choose(A);
  player.choose(B);
  player.choose(A);
  const before = structuredClone({ ...player });
  const demo = createDemo(player.size);
  assert.deepEqual(demo.game, new Game(8));
  for (let step = 1; step <= 255; step++) {
    const upcoming = demo.upcoming;
    demo.next();
    assert.equal(demo.game.history.length, step);
    assert.deepEqual(demo.game.history.at(-1), upcoming);
  }
  assert.equal(demo.game.won, true);
  assert.equal(demo.upcoming, undefined);
  demo.next();
  assert.equal(demo.game.history.length, 255);
  assert.deepEqual({ ...player }, before);
});

test('invalid sizes and peg indices cannot change the board', () => {
  const game = new Game(3);
  for (const size of [-1, 2.5, NaN, 9]) {
    assert.throws(() => solve(size, A, C, B), RangeError);
    assert.throws(() => game.reset(size), RangeError);
  }
  assert.throws(() => game.reset(0), RangeError);
  for (const peg of [-1, 3, 1.5]) {
    assert.throws(() => game.choose(peg), RangeError);
  }
  assert.deepEqual(game, new Game(3));
});

// Measures every board from the solved one, without using the engine.
function distancesToGoal(n) {
  const goal = 'C'.repeat(n);
  const distances = new Map([[goal, 0]]);
  const queue = [goal];
  for (const board of queue) {
    for (let disk = 0; disk < n; disk++) {
      const smaller = board.slice(0, disk);
      if (smaller.includes(board[disk])) continue;
      for (const peg of 'ABC') {
        if (peg === board[disk] || smaller.includes(peg)) continue;
        const next = smaller + peg + board.slice(disk + 1);
        if (distances.has(next)) continue;
        distances.set(next, distances.get(board) + 1);
        queue.push(next);
      }
    }
  }
  return distances;
}

// 'ACB' means disk 1 on A, disk 2 on C and disk 3 on B.
const toPegs = board => [...'ABC'].map(peg =>
  Array.from(board, (_, i) => board.length - i).filter(disk => board[disk - 1] === peg));

for (let n = 1; n <= 8; n++) {
  test(`hints are legal and shortest from every ${n}-disk board`, () => {
    const distances = distancesToGoal(n);
    assert.equal(distances.size, 3 ** n);
    for (const [board, distance] of distances) {
      const pegs = toPegs(board);
      assert.equal(solveFrom(pegs).length, distance);
      const move = nextMove(pegs);
      assert.deepEqual(pegs, toPegs(board));
      if (!distance) {
        assert.equal(move, null);
        continue;
      }
      const { disk, from, to } = move;
      assert.equal(pegs[from].at(-1), disk);
      assert.ok(!pegs[to].length || pegs[to].at(-1) > disk);
      const after = board.slice(0, disk - 1) + 'ABC'[to] + board.slice(disk);
      assert.equal(distances.get(after), distance - 1);
    }
  });
}

test('a hint from the full stack is the same as the recursive solution', () => {
  for (let n = 1; n <= 8; n++) {
    assert.deepEqual(solveFrom(new Game(n).pegs), solve(n, A, C, B));
  }
});

test('a hint starts from the current board and never changes the player\'s game', () => {
  const player = new Game(4);
  for (const peg of [A, B, A, C, B, A]) player.choose(peg);
  player.choose(C);
  const before = structuredClone({ ...player });
  const hint = createHint(player);
  assert.deepEqual(hint.game.pegs, player.pegs);
  assert.equal(hint.step, 0);
  assert.equal(hint.total, solveFrom(player.pegs).length);
  for (let step = 1; step <= hint.total; step++) {
    hint.next();
    assert.equal(hint.step, step);
    assert.deepEqual({ ...player }, before);
  }
  assert.ok(hint.game.won);
  hint.next();
  assert.equal(hint.step, hint.total);
  hint.goTo(0);
  assert.deepEqual(hint.game.pegs, player.pegs);
  assert.deepEqual({ ...player }, before);
  player.undo();
  assert.equal(player.history.length, before.history.length - 1);
});

test('the slider can jump forward, back, to step 0 and to the last step', () => {
  const player = new Game(8);
  player.choose(A);
  const before = structuredClone({ ...player });
  const boards = [];
  const walk = createDemo(8);
  for (let step = 0; step <= 255; step++) {
    boards.push(structuredClone({ ...walk.game }));
    walk.next();
  }
  const demo = createDemo(8);
  for (const step of [128, 3, 200, 199, 0, 255, 1, 255, 0]) {
    demo.goTo(step);
    assert.equal(demo.step, step);
    assert.deepEqual({ ...demo.game }, boards[step]);
    assert.deepEqual(demo.upcoming, solve(8, A, C, B)[step]);
  }
  demo.goTo(999);
  assert.equal(demo.step, 255);
  demo.goTo(-1);
  assert.equal(demo.step, 0);
  assert.deepEqual({ ...player }, before);
});
