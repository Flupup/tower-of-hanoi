# Tower of Hanoi

Move a stack of numbered disks from A to C, ask for a hint from any position, or watch the shortest solution to see how recursion works.

![A six-disk game after four moves, with three disks on A, two on B and one on C](media/gameplay.png)

## Features and rules

Play with **3–8 disks** (four by default). The board tracks your moves alongside the minimum. **Hint** shows the shortest way to finish from your current board. **Watch solution** plays the full solution, explains each move and groups the moves into three stages. Neither one changes your game, and both respect your device's reduced motion preference.

Move the entire stack from A to C, using B as a helper. Move only one disk at a time, always from the top of a stack. A disk can land on an empty peg or on a larger disk.

| Control | Action |
| --- | --- |
| Peg A, B or C | Click or tap the source, then the destination. With a keyboard, use Tab or Shift+Tab to reach a peg and Enter or Space to choose it. |
| Same peg or Escape | Cancel the selection. |
| Undo | Reverse the last move, even after winning. |
| Reset or change the disk count | Start a new game on A. |
| Hint | Open a paused preview that starts from your current board and names the next move. Not available after a win. |
| Watch solution | Open a separate demo from the full stack. It starts playing by itself, one move every 1.4 seconds. With reduced motion, it opens paused. |
| Play / Pause | Control automatic playback in the demo. |
| Next | Advance one move in a hint or the demo. In the demo, it also pauses playback. |
| Step slider | Pause the demo and jump to any step, forward or back. With a keyboard, use the arrow keys, Home and End. |
| Exit hint or Exit demo | Return to your board with your selection, move count and Undo history intact. |

Try **3 disks** and **Watch solution**. Press **Pause**, then move the slider to step 3. Notice how C is now empty and disk 3 is ready to move. Press **Next** to move it, or move the slider back to see how the smaller disks got to B.

## Run locally

The app uses HTML, CSS, native JavaScript modules and local SVG artwork. There is no install or build step. From the repository root, start a local HTTP server with Python 3.

```sh
python -m http.server 8000 --bind 127.0.0.1 --directory docs
```

Open [http://127.0.0.1:8000/](http://127.0.0.1:8000/). Serving over HTTP lets the browser load the JavaScript modules. The relative asset paths also work when GitHub Pages serves `docs/` under a project subpath.

## Project structure

- `docs/engine.js` contains the rules, game state, recursive solver and hints. It runs without a browser.
- `docs/app.js` connects the board to player input and controls hints and demo playback.
- `docs/` also contains the page (`index.html`), styles (`styles.css`) and artwork (`tower.svg` and `meadow.svg`). The empty `.nojekyll` file tells GitHub Pages to skip Jekyll.
- `tests/engine.test.js` checks the engine. `package.json` defines the test command.
- `media/gameplay.png` is the screenshot shown above.

## How the solution works

A **stack** lets you add or remove items only at the top. Each peg is an array ordered from bottom to top. For example, `[3, 2, 1]` has disk 3 at the bottom and disk 1, the smallest, ready to move.

**Recursion** means solving a problem by calling the same function on a smaller version of it. Each recursive call handles a stack with one fewer disk. When the stack is empty, the function returns without making a move.

Each transfer has a source (`from`), a destination (`to`) and a helper (`spare`). In a three-disk game, moving disk 3 from A to C requires uncovering it and leaving C empty. The only place for disks 1 and 2 is B. This splits the puzzle into two smaller transfers with one move of disk 3 between them.

| Step | Disk | Move | What changes |
| ---: | ---: | :---: | --- |
| 1 | 1 | A → C | Use C as the helper to uncover disk 2. |
| 2 | 2 | A → B | Put disk 2 on B and uncover disk 3. |
| 3 | 1 | C → B | Finish the small stack on B and clear C. |
| 4 | 3 | A → C | Move the largest disk to its final position. |
| 5 | 1 | B → A | Use A as the helper to uncover disk 2. |
| 6 | 2 | B → C | Place disk 2 on disk 3. |
| 7 | 1 | A → C | Complete the stack on C. |

In steps 1–3 the smaller stack travels from A to B, so C helps. In steps 5–7 it travels from B to C, so A helps. The helper changes because each call uses the one peg left over.

The [engine](docs/engine.js) appends moves to a single list shared by the recursive calls. A transfer of zero disks leaves the list alone.

```text
solve(n, from, to, spare, moves = []):
    if n == 0: return moves
    solve(n - 1, from, spare, to, moves)
    append { disk: n, from, to } to moves
    solve(n - 1, spare, to, from, moves)
    return moves
```

### Why this is optimal for three pegs

The largest disk needs a clear path from its peg to an empty peg. Before its first move, all smaller disks must be stacked on the third peg. After its last move to C, the smaller stack must move onto it. Each transfer takes at least the minimum for one fewer disk. The algorithm achieves both minima and moves the largest disk exactly once.

Write **T(n)** for the minimum number of moves. Then **T(0) = 0** and **T(n) = 2T(n − 1) + 1**. Adding one to both sides gives `T(n) + 1 = 2(T(n − 1) + 1)`. Starting at `T(0) + 1 = 1` and doubling n times gives `T(n) + 1 = 2ⁿ`. So **T(n) = 2ⁿ − 1**. Four disks require 15 moves and eight require 255.

Generating the moves takes **Θ(2ⁿ) time**. The recursion reaches **O(n) depth**, and storing the full move list takes **Θ(2ⁿ) space**.

### Hints from any board

The recursive solver assumes a full stack, so hints use a different method. Start with the target on C and go from the largest disk to the smallest:

- If a disk is already on the target, leave it there.
- If not, it must move to the target. Every smaller disk must first gather on the third peg, so that peg becomes the target for the smaller disks.

The last disk found this way is the next move. Repeating this until the stack is on C gives the shortest solution from that board.

## Tests

Run the built-in Node.js test runner from the repository root with Node.js 22 or later.

```sh
npm test
```

The [tests](tests/engine.test.js) replay solutions for 1–8 disks, independently checking legality, disk conservation, stack order, the final board and the minimum move count. For every legal board with 1–8 disks (9,840 boards), they compare the number of moves left with a separate breadth-first search, and check that each hint is legal and shortens the solution by one. They also cover jumping between steps, the empty transfer, invalid moves, cancellation, undo and reset, and check that hints and the demo leave the player's game unchanged.

## Limitations

Hints can suggest moves from any board, but Watch solution always starts from the full stack on A. Hints and the demo only show moves. They do not play them in your game. Play is limited to three pegs and 3–8 disks. Progress lives in memory and clears on reload.

## License

[MIT](LICENSE)
