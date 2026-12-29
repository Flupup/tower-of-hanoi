import test from 'node:test';
import assert from 'node:assert/strict';
import { Game, createDemo, solve } from '../docs/engine.js';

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
