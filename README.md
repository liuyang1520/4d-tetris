# Hyperfall 4D

Open [index.html](index.html) in a modern browser. The game works offline without a server, build step, or external packages. Gravity starts with your first move.

## Learn in the game

Open **How to play** with H or the question mark, then choose **Guided practice**. Follow the highlighted controls on a separate board with gravity stopped. You can leave at any step without changing your score or your live board.

**Keep the middle entrance clear.** Every piece enters at W 0. Repeated hard drops in the middle will block the next piece. Use Q or E while the piece is high enough to move past the stacks.

## Try the fourth dimension

The three wells are slices of a single 5 × 10 × 5 × 3 board. Each block has a horizontal position X, a height Y, a depth Z and a slice W. Pieces fall along Y. A piece that reaches into two or three wells still moves and lands as one object.

In a fresh run, press **R** on the opening piece. The cubes at either end of its X axis rotate into the neighboring wells. Dashed links mark connections across W. Press **R** once more to bring this symmetric piece back to the center, then **Space** to clear two lines across W. For the gold piece, use **Q → ↑ ↑ Space** to complete the back row in the left well.

| Input | Action |
| --- | --- |
| ← → | Move along X |
| ↑ ↓ | Move along Z |
| Q / E | Move one well left or right |
| X / Y / Z | Rotate a quarter turn around that axis |
| R | Rotate a quarter turn in the X–W plane |
| Shift | Soft drop |
| Space | Hard drop |
| V | Toggle overhead grids on larger screens |
| P / Escape | Pause or resume |
| H / M | Show help or toggle sound |

The on-screen keys also work by touch or click. Tap a W label to move toward that well. The translucent outline previews the landing. The overhead grids, always shown on phones, give each column’s height and outline the landing footprint in white.

## Scoring

Fill five cells along X or Z within a well, or three along W at the same position and height. Colors can mix. All completed lines clear together, then the remaining blocks fall and can trigger chains.

- Each piece placed earns 10 points. Each soft-drop step earns 1 point and each hard-drop step earns 2.
- A line earns 100 points, plus 50 for a W line. The line award is multiplied by your level and the wave number in the chain.
- Every eight lines advance the level and speed up gravity. The run ends when the next piece cannot fit at the top of the middle well, even if the side wells have room.

Best score and sound preference use local browser storage when available. The guide lists your old best from the automatic well-switching rules separately.

## Development

Run `node --test` with a current Node.js installation to check the game engine. The browser needs only `index.html`, `style.css`, `mark.svg`, `engine.js`, `scene.js` and `game.js`.
