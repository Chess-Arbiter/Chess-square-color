import { StyleSheet, Text, View } from 'react-native';
import { FILES, RANKS, Square, squareColor, squareName } from '../squares';
import { colors, shadow } from '../theme';

interface MiniBoardProps {
  target?: Square;
  showCoords?: boolean;
}

const RANKS_TOP_DOWN = [...RANKS].reverse();

export default function MiniBoard({ target, showCoords = true }: MiniBoardProps) {
  return (
    <View style={styles.board} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {RANKS_TOP_DOWN.map((rank) =>
        FILES.map((_, file) => {
          const square = { file, rank };
          const isLight = squareColor(square) === 'white';
          const isTarget = file === target?.file && rank === target?.rank;
          const coordColor = { color: isLight ? colors.darkSquare : colors.lightSquare };
          return (
            <View
              key={squareName(square)}
              style={[
                styles.square,
                { backgroundColor: isLight ? colors.lightSquare : colors.darkSquare },
                isTarget && styles.target,
              ]}
            >
              {showCoords && file === 0 && <Text style={[styles.coord, styles.rank, coordColor]}>{rank}</Text>}
              {showCoords && rank === 1 && (
                <Text style={[styles.coord, styles.file, coordColor]}>{FILES[file]}</Text>
              )}
            </View>
          );
        })
      )}
    </View>
  );
}

export function BoardPlaceholder() {
  return <View style={[styles.board, styles.placeholder]} />;
}

const styles = StyleSheet.create({
  board: {
    width: 240,
    maxWidth: '100%',
    aspectRatio: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    borderRadius: 6,
    overflow: 'hidden',
    boxShadow: shadow,
  },
  placeholder: {
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.line,
    boxShadow: 'none',
  },
  square: {
    width: '12.5%',
    height: '12.5%',
  },
  // Two rings so the target stands out on both light and dark squares.
  target: {
    boxShadow: `inset 0 0 0 2px ${colors.card}, inset 0 0 0 4px ${colors.primary}`,
  },
  coord: {
    position: 'absolute',
    fontSize: 9,
    fontWeight: '600',
    lineHeight: 10,
  },
  rank: { top: 2, left: 2 },
  file: { bottom: 1, right: 2 },
});
