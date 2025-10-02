// lib/othello.ts
export type Cell = 'B' | 'W' | null;
export type Board = Cell[][];
export type Player = 'B' | 'W';

export const BOARD_SIZE = 8 as const;
const DIRS = [
  [-1, -1], [-1, 0], [-1, 1],
  [0, -1],          [0, 1],
  [1, -1],  [1, 0], [1, 1],
] as const;

export const opponent = (p: Player): Player => (p === 'B' ? 'W' : 'B');

export function initBoard(): Board {
  const b: Board = Array.from({ length: BOARD_SIZE }, () =>
    Array<Cell>(BOARD_SIZE).fill(null)
  );
  const mid = BOARD_SIZE / 2;
  b[mid - 1][mid - 1] = 'W';
  b[mid][mid] = 'W';
  b[mid - 1][mid] = 'B';
  b[mid][mid - 1] = 'B';
  return b;
}

function inBounds(r: number, c: number) {
  return r >= 0 && r < BOARD_SIZE && c >= 0 && c < BOARD_SIZE;
}

export function getFlips(board: Board, r: number, c: number, player: Player): [number, number][] {
  if (board[r][c] !== null) return [];
  const opp = opponent(player);
  const flips: [number, number][] = [];

  for (const [dr, dc] of DIRS) {
    let rr = r + dr, cc = c + dc;
    const path: [number, number][] = [];
    while (inBounds(rr, cc) && board[rr][cc] === opp) {
      path.push([rr, cc]);
      rr += dr; cc += dc;
    }
    if (inBounds(rr, cc) && board[rr][cc] === player && path.length > 0) {
      flips.push(...path);
    }
  }
  return flips;
}

export function getValidMoves(board: Board, player: Player) {
  const moves: { r: number; c: number; flips: [number, number][] }[] = [];
  for (let r = 0; r < BOARD_SIZE; r++) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      const flips = getFlips(board, r, c, player);
      if (flips.length) moves.push({ r, c, flips });
    }
  }
  return moves;
}

export function applyMove(board: Board, r: number, c: number, player: Player): Board {
  const flips = getFlips(board, r, c, player);
  if (!flips.length) return board;
  const next = board.map(row => row.slice());
  next[r][c] = player;
  for (const [fr, fc] of flips) next[fr][fc] = player;
  return next;
}

export function score(board: Board) {
  let B = 0, W = 0;
  for (const row of board) {
    for (const cell of row) {
      if (cell === 'B') B++;
      else if (cell === 'W') W++;
    }
  }
  return { B, W };
}

export function hasAnyMove(board: Board, player: Player) {
  return getValidMoves(board, player).length > 0;
}

export function isGameOver(board: Board) {
  return !hasAnyMove(board, 'B') && !hasAnyMove(board, 'W');
}

// --- AI: 2段階（Easy=貪欲 / Hard=ミニマックス(αβ)） ---

// 評価: 角>辺>その他 + 可動性 + 石差 の簡易評価
function evaluate(board: Board, me: Player) {
  const opp = opponent(me);
  const { B, W } = score(board);
  const discDiff = (me === 'B' ? B - W : W - B);

  const myMoves = getValidMoves(board, me).length;
  const oppMoves = getValidMoves(board, opp).length;
  const mobility = myMoves - oppMoves;

  const corners: [number, number][] = [
    [0, 0], [0, BOARD_SIZE - 1], [BOARD_SIZE - 1, 0], [BOARD_SIZE - 1, BOARD_SIZE - 1],
  ];
  let cornerScore = 0;
  for (const [r, c] of corners) {
    if (board[r][c] === me) cornerScore += 1;
    else if (board[r][c] === opp) cornerScore -= 1;
  }

  return cornerScore * 25 + mobility * 5 + discDiff;
}

// Easy: ひっくり返す枚数最大
export function greedyBestMove(board: Board, player: Player) {
  const moves = getValidMoves(board, player);
  if (!moves.length) return null;
  // 角優先のタイブレーク
  const isCorner = (r: number, c: number) =>
    (r === 0 || r === BOARD_SIZE - 1) && (c === 0 || c === BOARD_SIZE - 1);

  let best = moves[0];
  let bestScore = best.flips.length + (isCorner(best.r, best.c) ? 100 : 0);
  for (const m of moves) {
    const s = m.flips.length + (isCorner(m.r, m.c) ? 100 : 0);
    if (s > bestScore) { best = m; bestScore = s; }
  }
  return { r: best.r, c: best.c };
}

// Hard: ミニマックス（深さ3）
export function minimaxBestMove(board: Board, player: Player, depth = 3) {
  const moves = getValidMoves(board, player);
  if (!moves.length) return null;

  const me = player;
  const opp = opponent(player);

  function ab(node: Board, turn: Player, d: number, alpha: number, beta: number): number {
    if (d === 0 || isGameOver(node)) return evaluate(node, me);

    const legal = getValidMoves(node, turn);
    if (!legal.length) {
      // パス
      return ab(node, opponent(turn), d - 1, alpha, beta);
    }

    if (turn === me) {
      let v = -Infinity;
      for (const m of legal) {
        const child = applyMove(node, m.r, m.c, turn);
        v = Math.max(v, ab(child, opponent(turn), d - 1, alpha, beta));
        alpha = Math.max(alpha, v);
        if (beta <= alpha) break;
      }
      return v;
    } else {
      let v = Infinity;
      for (const m of legal) {
        const child = applyMove(node, m.r, m.c, turn);
        v = Math.min(v, ab(child, opponent(turn), d - 1, alpha, beta));
        beta = Math.min(beta, v);
        if (beta <= alpha) break;
      }
      return v;
    }
  }

  let bestMove = moves[0];
  let bestVal = -Infinity;
  for (const m of moves) {
    const child = applyMove(board, m.r, m.c, player);
    const val = ab(child, opp, depth - 1, -Infinity, Infinity);
    if (val > bestVal) { bestVal = val; bestMove = m; }
  }
  return { r: bestMove.r, c: bestMove.c };
}
