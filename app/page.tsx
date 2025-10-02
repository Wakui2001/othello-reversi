// app/page.tsx
"use client";

import { useEffect, useMemo, useState } from "react";
import type { Board, Player } from "@/lib/othello";
import {
  BOARD_SIZE, initBoard, getValidMoves, applyMove, opponent,
  greedyBestMove, minimaxBestMove, isGameOver, score
} from "@/lib/othello";

type Level = "easy" | "hard";

export default function Home() {
  const [board, setBoard] = useState<Board>(initBoard());
  const [turn, setTurn] = useState<Player>("B");        // 先手：黒
  const [human, setHuman] = useState<Player>("B");      // 人間の色
  const ai = useMemo<Player>(() => opponent(human), [human]);
  const [level, setLevel] = useState<Level>("easy");
  const moves = useMemo(() => getValidMoves(board, turn), [board, turn]);

  const { B, W } = score(board);
  const over = isGameOver(board);

  function reset(newHuman: Player = human) {
    setBoard(initBoard());
    setTurn("B");
    setHuman(newHuman);
  }

  function play(r: number, c: number) {
    const mv = moves.find(m => m.r === r && m.c === c);
    if (!mv) return;
    const nb = applyMove(board, r, c, turn);
    const nextTurn = opponent(turn);
    // パス判定
    if (getValidMoves(nb, nextTurn).length > 0) {
      setBoard(nb);
      setTurn(nextTurn);
    } else if (getValidMoves(nb, turn).length > 0) {
      setBoard(nb);
      // 相手がパス → 同じ手番続行
    } else {
      setBoard(nb); // 両者打てない → ゲーム終了
    }
  }

  // AIの手番なら自動で打つ
  useEffect(() => {
    if (over) return;
    if (turn !== ai) return;

    const id = setTimeout(() => {
      const best = (level === "hard")
        ? minimaxBestMove(board, ai, 3)
        : greedyBestMove(board, ai);
      if (best) play(best.r, best.c);
      else setTurn(opponent(turn)); // AIがパス
    }, 350); // 少し間を置いて自然に

    return () => clearTimeout(id);
  }, [turn, ai, level, board, over]); // eslint-disable-line

  const canClick = (r: number, c: number) =>
    turn === human && !!moves.find(m => m.r === r && m.c === c);

  return (
    <main className="mx-auto max-w-3xl p-4">
      <h1 className="text-2xl font-bold mb-3">Othello / Reversi（自分 vs 機械）</h1>

      <div className="flex gap-4 flex-wrap items-center mb-4">
        <div className="px-3 py-2 border rounded">Turn: <b>{turn === "B" ? "黒" : "白"}</b></div>
        <div className="px-3 py-2 border rounded">Score: 黒 {B} - 白 {W}</div>
        {over && (
          <div className="px-3 py-2 border rounded bg-yellow-100">
            ゲーム終了：{B === W ? "引き分け" : B > W ? "黒の勝ち" : "白の勝ち"}
          </div>
        )}
      </div>

      <div className="flex gap-4 flex-wrap items-center mb-6">
        <label className="flex items-center gap-2">
          <span>あなたの色:</span>
          <select
            className="border rounded px-2 py-1"
            value={human}
            onChange={(e) => reset(e.target.value as Player)}
            disabled={!(B === 2 && W === 2)} // 開始直後のみ変更可
          >
            <option value="B">黒（先手）</option>
            <option value="W">白（後手）</option>
          </select>
        </label>

        <label className="flex items-center gap-2">
          <span>難易度:</span>
          <select
            className="border rounded px-2 py-1"
            value={level}
            onChange={(e) => setLevel(e.target.value as Level)}
          >
            <option value="easy">Easy（貪欲）</option>
            <option value="hard">Hard（深さ3）</option>
          </select>
        </label>

        <button
          className="border rounded px-3 py-2 hover:bg-gray-50"
          onClick={() => reset(human)}
        >
          リセット
        </button>
      </div>

      <BoardUI
        board={board}
        highlight={turn === human ? moves.map(m => [m.r, m.c] as [number, number]) : []}
        onCell={(r, c) => canClick(r, c) && play(r, c)}
      />

      <p className="text-sm text-gray-500 mt-6">
        ルールは一般的なオセロ準拠です（角が強い・打てなければパスなど）。
      </p>
    </main>
  );
}

function BoardUI({
  board,
  highlight,
  onCell,
}: {
  board: Board;
  highlight: [number, number][];
  onCell: (r: number, c: number) => void;
}) {
  const isHL = (r: number, c: number) =>
    highlight.some(([rr, cc]) => rr === r && cc === c);

  return (
    <div
      className="inline-grid"
      style={{
        gridTemplateColumns: `repeat(${BOARD_SIZE}, 48px)`,
        gridTemplateRows: `repeat(${BOARD_SIZE}, 48px)`,
        background: "#0f7a2a",
        border: "6px solid #0a5a1f",
        borderRadius: 8,
        boxShadow: "0 10px 16px rgba(0,0,0,.15)",
      }}
    >

      {board.map((row, r) =>
        row.map((cell, c) => (
          <button
            key={`${r}-${c}`}
            onClick={() => onCell(r, c)}
            aria-label={`cell ${r},${c}`}
            style={{
              border: "1px solid rgba(0,0,0,.2)",
              position: "relative",
            }}
          >
            {/* 置ける位置のガイド */}
            {isHL(r, c) && (
              <span
                style={{
                  position: "absolute",
                  inset: 0,
                  display: "grid",
                  placeItems: "center",
                }}
              >
                <span
                  style={{
                    width: 10,
                    height: 10,
                    borderRadius: "50%",
                    background: "rgba(255,255,255,.6)",
                    outline: "2px solid rgba(0,0,0,.25)",
                    outlineOffset: 1,
                  }}
                />
              </span>
            )}

            {/* 駒 */}
            {cell && (
              <span
                style={{
                  position: "absolute",
                  inset: 0,
                  display: "grid",
                  placeItems: "center",
                }}
              >
                <span
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: "50%",
                    background: cell === "B" ? "#111" : "#fafafa",
                    boxShadow:
                      cell === "B"
                        ? "inset 0 4px 8px rgba(255,255,255,.12)"
                        : "inset 0 -4px 8px rgba(0,0,0,.15)",
                  }}
                />
              </span>
            )}
          </button>
        ))
      )}
    </div>
  );
}
