import { FILES, randomSquare, squareColor, squareName } from '../squares';

describe('squareColor', () => {
  test.each([
    ['a1', 0, 1, 'black'],
    ['h1', 7, 1, 'white'],
    ['a8', 0, 8, 'white'],
    ['h8', 7, 8, 'black'],
    ['e4', 4, 4, 'white'],
    ['d4', 3, 4, 'black'],
  ] as const)('%s is %s', (_name, file, rank, color) => {
    expect(squareColor({ file, rank })).toBe(color);
  });

  test('neighbouring squares alternate', () => {
    for (let file = 0; file < 8; file++) {
      for (let rank = 1; rank <= 8; rank++) {
        const color = squareColor({ file, rank });
        if (file < 7) expect(squareColor({ file: file + 1, rank })).not.toBe(color);
        if (rank < 8) expect(squareColor({ file, rank: rank + 1 })).not.toBe(color);
      }
    }
  });
});

test('squareName', () => {
  expect(squareName({ file: 0, rank: 1 })).toBe('a1');
  expect(squareName({ file: 7, rank: 8 })).toBe('h8');
  expect(FILES).toHaveLength(8);
});

describe('randomSquare', () => {
  test('stays on the board and never repeats the excluded square', () => {
    const exclude = { file: 4, rank: 4 };
    for (let i = 0; i < 500; i++) {
      const sq = randomSquare(exclude);
      expect(sq.file).toBeGreaterThanOrEqual(0);
      expect(sq.file).toBeLessThanOrEqual(7);
      expect(sq.rank).toBeGreaterThanOrEqual(1);
      expect(sq.rank).toBeLessThanOrEqual(8);
      expect(sq).not.toEqual(exclude);
    }
  });
});
