import { GameState, emptyStreaks, gameReducer } from '../gameState';

const E4 = { file: 4, rank: 4 }; // white
const D4 = { file: 3, rank: 4 }; // black
const A1 = { file: 0, rank: 1 }; // black

function state(overrides: Partial<GameState> = {}): GameState {
  return {
    square: E4,
    answer: null,
    correct: 0,
    total: 0,
    streaks: emptyStreaks(),
    bests: {},
    boardMode: 'hidden',
    timer: 0,
    runState: 'ready',
    endsAt: 0,
    newRecord: false,
    ...overrides,
  };
}

describe('untimed', () => {
  test('a correct guess grows the streak and the best', () => {
    const s = gameReducer(state(), { type: 'guess', color: 'white', now: 0 });
    expect(s.answer).toEqual({ guess: 'white', correct: true });
    expect(s.streaks.hidden).toBe(1);
    expect(s.bests.hidden).toBe(1);
    expect(s.runState).toBe('ready');
  });

  test('a wrong guess resets the streak but keeps the best', () => {
    const s = gameReducer(state({ streaks: { ...emptyStreaks(), hidden: 5 }, bests: { hidden: 5 } }), {
      type: 'guess',
      color: 'black',
      now: 0,
    });
    expect(s.answer?.correct).toBe(false);
    expect(s.streaks.hidden).toBe(0);
    expect(s.bests.hidden).toBe(5);
  });

  test('a second guess before "next" is ignored', () => {
    const s1 = gameReducer(state(), { type: 'guess', color: 'white', now: 0 });
    expect(gameReducer(s1, { type: 'guess', color: 'black', now: 0 })).toBe(s1);
  });

  test('streaks are kept per board mode', () => {
    let s = state({ streaks: { hidden: 3, coords: 7, plain: 0 } });
    s = gameReducer(s, { type: 'setBoardMode', mode: 'coords', square: D4 });
    expect(s.boardMode).toBe('coords');
    expect(s.square).toBe(E4); // untimed: no restart
    s = gameReducer(s, { type: 'guess', color: 'white', now: 0 });
    expect(s.streaks).toEqual({ hidden: 3, coords: 8, plain: 0 });
  });

  test('resetStreak only clears the current mode', () => {
    const s = gameReducer(state({ streaks: { hidden: 3, coords: 7, plain: 1 } }), { type: 'resetStreak', square: D4 });
    expect(s.streaks).toEqual({ hidden: 0, coords: 7, plain: 1 });
    expect(s.square).toBe(D4);
  });
});

describe('timed', () => {
  const timed = (o: Partial<GameState> = {}) => state({ timer: 30, ...o });

  test('the clock starts with the first answer', () => {
    const s = gameReducer(timed(), { type: 'guess', color: 'white', now: 1000 });
    expect(s.runState).toBe('running');
    expect(s.endsAt).toBe(31000);
    expect(s.correct).toBe(1);
    expect(s.streaks.hidden).toBe(0); // timed games don't touch untimed streaks
  });

  test('a tick at the deadline ends the run and records a new best', () => {
    const running = timed({ runState: 'running', endsAt: 31000, correct: 12, total: 14, bests: { 'hidden:30': 10 } });
    expect(gameReducer(running, { type: 'tick', now: 30999 })).toBe(running);
    const over = gameReducer(running, { type: 'tick', now: 31000 });
    expect(over.runState).toBe('over');
    expect(over.bests['hidden:30']).toBe(12);
    expect(over.newRecord).toBe(true);
  });

  test('no new record when the score does not beat the best', () => {
    const over = gameReducer(timed({ runState: 'running', endsAt: 1, correct: 3, bests: { 'hidden:30': 10 } }), {
      type: 'tick',
      now: 1,
    });
    expect(over.newRecord).toBe(false);
    expect(over.bests['hidden:30']).toBe(10);
  });

  test('an answer after the deadline is not counted and ends the run', () => {
    const running = timed({ runState: 'running', endsAt: 31000, correct: 5, total: 5 });
    const s = gameReducer(running, { type: 'guess', color: 'white', now: 31050 });
    expect(s.runState).toBe('over');
    expect(s.correct).toBe(5);
    expect(s.total).toBe(5);
    expect(s.bests['hidden:30']).toBe(5);
  });

  test('guesses and "next" are ignored once the run is over', () => {
    const over = timed({ runState: 'over', square: A1 });
    expect(gameReducer(over, { type: 'guess', color: 'black', now: 0 })).toBe(over);
    expect(gameReducer(over, { type: 'next', square: E4 })).toBe(over);
  });

  test('changing board mode or timer restarts the challenge', () => {
    const running = timed({ runState: 'running', endsAt: 31000, correct: 5, total: 6 });
    for (const s of [
      gameReducer(running, { type: 'setBoardMode', mode: 'plain', square: D4 }),
      gameReducer(running, { type: 'setTimer', timer: 60, square: D4 }),
    ]) {
      expect(s).toMatchObject({ runState: 'ready', correct: 0, total: 0, square: D4, answer: null });
    }
  });

  test('restart clears the score and keeps bests', () => {
    const over = timed({ runState: 'over', correct: 9, total: 10, bests: { 'hidden:30': 9 }, newRecord: true });
    const s = gameReducer(over, { type: 'restart', square: D4 });
    expect(s).toMatchObject({ runState: 'ready', correct: 0, total: 0, newRecord: false, bests: { 'hidden:30': 9 } });
  });
});
