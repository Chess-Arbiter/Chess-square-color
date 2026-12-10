import { useEffect, useReducer, useState } from 'react';
import {
  BOARD_MODES,
  BoardMode,
  Bests,
  GameState,
  Streaks,
  TIMERS,
  bestKey,
  emptyStreaks,
  gameReducer,
} from './gameState';
import { SquareColor, randomSquare } from './squares';
import { load, save } from './storage';

// How long an answer stays on screen before the next square.
const AUTO_NEXT_MS = 700;
const TIMED_CORRECT_NEXT_MS = 250;
const TIMED_WRONG_NEXT_MS = 900;

const BESTS_KEY = 'square-color:best-streaks';
const BOARD_MODE_KEY = 'square-color:board-mode';
const STREAKS_KEY = 'square-color:streaks';
const TIMER_KEY = 'square-color:timer';

function loadBoardMode(): BoardMode {
  const saved = load(BOARD_MODE_KEY);
  return BOARD_MODES.some((m) => m.value === saved) ? (saved as BoardMode) : 'hidden';
}

function loadTimer(): number {
  const saved = Number(load(TIMER_KEY));
  return TIMERS.some((t) => t.value === saved) ? saved : 0;
}

function loadBests(): Bests {
  try {
    const saved = JSON.parse(load(BESTS_KEY) ?? '{}');
    if (saved && typeof saved === 'object') return saved;
  } catch {
    // Corrupted value — start from zero.
  }
  return {};
}

function loadStreaks(): Streaks {
  const streaks = emptyStreaks();
  try {
    const saved = JSON.parse(load(STREAKS_KEY) ?? '{}');
    for (const { value } of BOARD_MODES) streaks[value] = Number(saved?.[value]) || 0;
  } catch {
    // Corrupted value — start from zero.
  }
  return streaks;
}

function initialState(): GameState {
  return {
    square: randomSquare(),
    answer: null,
    correct: 0,
    total: 0,
    streaks: loadStreaks(),
    bests: loadBests(),
    boardMode: loadBoardMode(),
    timer: loadTimer(),
    runState: 'ready',
    endsAt: 0,
    newRecord: false,
  };
}

// Game state plus its side effects: persistence, the countdown clock and auto-advance.
export function useSquareGame() {
  const [state, dispatch] = useReducer(gameReducer, undefined, initialState);
  const [now, setNow] = useState(() => Date.now());
  const { answer, bests, boardMode, endsAt, runState, square, streaks, timer } = state;
  const timed = timer > 0;

  // Persist whatever changed. Writing the just-loaded values on mount is harmless.
  useEffect(() => save(BESTS_KEY, JSON.stringify(bests)), [bests]);
  useEffect(() => save(STREAKS_KEY, JSON.stringify(streaks)), [streaks]);
  useEffect(() => save(BOARD_MODE_KEY, boardMode), [boardMode]);
  useEffect(() => save(TIMER_KEY, String(timer)), [timer]);

  // Tick the countdown while a challenge is running; the reducer ends it when time is up.
  useEffect(() => {
    if (runState !== 'running') return;
    const tick = () => {
      const time = Date.now();
      setNow(time);
      dispatch({ type: 'tick', now: time });
    };
    tick();
    const id = setInterval(tick, 100);
    return () => clearInterval(id);
  }, [runState, endsAt]);

  // Move on automatically: always in a challenge, and after correct answers otherwise.
  // An untimed wrong answer waits for "Next" so the board can be studied.
  useEffect(() => {
    if (!answer || runState === 'over') return;
    let delay: number;
    if (timed) delay = answer.correct ? TIMED_CORRECT_NEXT_MS : TIMED_WRONG_NEXT_MS;
    else if (answer.correct) delay = AUTO_NEXT_MS;
    else return;
    const id = setTimeout(() => dispatch({ type: 'next', square: randomSquare(square) }), delay);
    return () => clearTimeout(id);
  }, [answer, runState, timed, square]);

  const remainingMs =
    runState === 'running' ? Math.max(0, endsAt - now) : runState === 'over' ? 0 : timer * 1000;

  return {
    ...state,
    timed,
    remainingMs,
    best: bests[bestKey(boardMode, timer)] ?? 0,
    streak: streaks[boardMode],
    guess: (color: SquareColor) => dispatch({ type: 'guess', color, now: Date.now() }),
    next: () => dispatch({ type: 'next', square: randomSquare(square) }),
    restart: () =>
      dispatch(timed ? { type: 'restart', square: randomSquare(square) } : { type: 'resetStreak', square: randomSquare(square) }),
    setBoardMode: (mode: BoardMode) => dispatch({ type: 'setBoardMode', mode, square: randomSquare(square) }),
    setTimer: (value: number) => dispatch({ type: 'setTimer', timer: value, square: randomSquare(square) }),
  };
}
