import { Square, SquareColor, squareColor } from './squares';

// Pure game state and transitions. Randomness (the next square) and time are passed in with each
// action, so the reducer is deterministic and testable.

export type Answer = { guess: SquareColor; correct: boolean } | null;

// What the board shows while the player is still guessing.
export type BoardMode = 'hidden' | 'coords' | 'plain';

export const BOARD_MODES: { value: BoardMode; label: string }[] = [
  { value: 'hidden', label: 'No board' },
  { value: 'coords', label: 'Board + coords' },
  { value: 'plain', label: 'Blank board' },
];

// Challenge length in seconds; 0 means no timer.
export const TIMERS: { value: number; label: string }[] = [
  { value: 0, label: 'No timer' },
  { value: 30, label: '30s' },
  { value: 60, label: '1 min' },
  { value: 120, label: '2 min' },
];

// "ready": timer waits for the first answer; "over": time ran out, results are shown.
export type RunState = 'ready' | 'running' | 'over';

// Untimed bests are keyed by board mode ("hidden"), timed ones by mode and seconds ("hidden:60").
export type Bests = Record<string, number>;
// Current untimed streak per board mode, kept across mode switches and app restarts.
export type Streaks = Record<BoardMode, number>;

export interface GameState {
  square: Square;
  answer: Answer;
  correct: number;
  total: number;
  streaks: Streaks;
  bests: Bests;
  boardMode: BoardMode;
  timer: number;
  runState: RunState;
  endsAt: number;
  newRecord: boolean;
}

export type GameAction =
  | { type: 'guess'; color: SquareColor; now: number }
  | { type: 'next'; square: Square }
  | { type: 'restart'; square: Square }
  | { type: 'resetStreak'; square: Square }
  | { type: 'setBoardMode'; mode: BoardMode; square: Square }
  | { type: 'setTimer'; timer: number; square: Square }
  | { type: 'tick'; now: number };

export function bestKey(mode: BoardMode, timer: number): string {
  return timer ? `${mode}:${timer}` : mode;
}

export function emptyStreaks(): Streaks {
  return { hidden: 0, coords: 0, plain: 0 };
}

function withBest(bests: Bests, key: string, value: number): { bests: Bests; improved: boolean } {
  if (value <= (bests[key] ?? 0)) return { bests, improved: false };
  return { bests: { ...bests, [key]: value }, improved: true };
}

// Back to a fresh timed session: clears the score and puts the challenge back in "ready".
// The saved untimed streaks are left alone.
function restart(state: GameState, square: Square): GameState {
  return { ...state, square, answer: null, correct: 0, total: 0, runState: 'ready', endsAt: 0, newRecord: false };
}

// Time's up: show results and record the score.
function finish(state: GameState): GameState {
  const { bests, improved } = withBest(state.bests, bestKey(state.boardMode, state.timer), state.correct);
  return { ...state, runState: 'over', answer: null, bests, newRecord: improved };
}

export function gameReducer(state: GameState, action: GameAction): GameState {
  const timed = state.timer > 0;

  switch (action.type) {
    case 'guess': {
      if (state.answer || state.runState === 'over') return state;
      // An answer that arrives after the clock ran out (before the next tick) doesn't count.
      if (state.runState === 'running' && action.now >= state.endsAt) return finish(state);

      const isCorrect = squareColor(state.square) === action.color;
      const next: GameState = {
        ...state,
        answer: { guess: action.color, correct: isCorrect },
        total: state.total + 1,
        correct: state.correct + (isCorrect ? 1 : 0),
      };
      if (timed && state.runState === 'ready') {
        next.runState = 'running';
        next.endsAt = action.now + state.timer * 1000;
      }
      if (!timed) {
        const streak = isCorrect ? state.streaks[state.boardMode] + 1 : 0;
        next.streaks = { ...state.streaks, [state.boardMode]: streak };
        next.bests = withBest(state.bests, bestKey(state.boardMode, 0), streak).bests;
      }
      return next;
    }

    case 'next':
      if (state.runState === 'over') return state;
      return { ...state, square: action.square, answer: null };

    case 'restart':
      return restart(state, action.square);

    case 'resetStreak':
      return {
        ...state,
        square: action.square,
        answer: null,
        streaks: { ...state.streaks, [state.boardMode]: 0 },
      };

    case 'setBoardMode': {
      if (action.mode === state.boardMode) return state;
      const next = { ...state, boardMode: action.mode };
      // Timed bests are per board mode, so switching starts a new challenge. Untimed streaks are
      // kept per mode, so the new mode simply shows its own saved streak.
      return timed ? restart(next, action.square) : next;
    }

    case 'setTimer':
      if (action.timer === state.timer) return state;
      return restart({ ...state, timer: action.timer }, action.square);

    case 'tick':
      return state.runState === 'running' && action.now >= state.endsAt ? finish(state) : state;
  }
}
