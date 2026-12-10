import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Linking,
  Pressable,
  ScrollView,
  type ScrollViewInstance,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import MiniBoard, { BoardPlaceholder } from './components/MiniBoard';
import { SegmentButton, Segmented } from './components/Segmented';
import Stat from './components/Stat';
import { Answer, BOARD_MODES, BoardMode, TIMERS, bestKey } from './gameState';
import { SquareColor, squareColor, squareName } from './squares';
import { colors, monospace, radius, shadow } from './theme';
import { useSquareGame } from './useSquareGame';

const PRIVACY_URL = 'https://chessarbiter.info/privacy/square-color';

function useReduceMotion(): boolean {
  const [reduceMotion, setReduceMotion] = useState(false);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReduceMotion);
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    return () => sub.remove();
  }, []);
  return reduceMotion;
}

export default function Game() {
  const game = useSquareGame();
  const { answer, best, bests, boardMode, correct, newRecord, remainingMs, runState, square, streak, timed, timer, total } =
    game;
  const reduceMotion = useReduceMotion();

  // Taps that change the layout below (settings, answers) scroll to the end, so the board and
  // answer buttons are on screen. The scroll is retried when the content size changes, because
  // the new layout may not be measured yet when the tap is handled.
  const scrollRef = useRef<ScrollViewInstance>(null);
  const scrollPending = useRef(false);
  const scrollToEnd = useCallback(() => {
    scrollPending.current = true;
    requestAnimationFrame(() => scrollRef.current?.scrollToEnd({ animated: !reduceMotion }));
    setTimeout(() => (scrollPending.current = false), 500);
  }, [reduceMotion]);

  const changeBoardMode = (mode: BoardMode) => {
    scrollToEnd();
    game.setBoardMode(mode);
  };

  const changeTimer = (value: number) => {
    scrollToEnd();
    game.setTimer(value);
  };

  const guess = (color: SquareColor) => {
    if (answer || runState === 'over') return;
    game.guess(color);
    scrollToEnd();
  };

  // Shake the square name on a wrong answer.
  const [shake] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!answer || answer.correct || reduceMotion) return;
    shake.setValue(0);
    Animated.sequence([
      Animated.timing(shake, { toValue: -6, duration: 75, useNativeDriver: true }),
      Animated.timing(shake, { toValue: 6, duration: 150, useNativeDriver: true }),
      Animated.timing(shake, { toValue: 0, duration: 75, useNativeDriver: true }),
    ]).start();
  }, [answer, reduceMotion, shake]);

  const accuracy = total ? Math.round((correct / total) * 100) : 0;
  const actual = squareColor(square);
  const secondsLeft = Math.ceil(remainingMs / 1000);

  return (
    <ScrollView
      ref={scrollRef}
      style={styles.scroll}
      contentContainerStyle={styles.content}
      onContentSizeChange={() => {
        if (scrollPending.current) scrollRef.current?.scrollToEnd({ animated: !reduceMotion });
      }}
    >
      <View style={styles.header}>
        <Text style={styles.title} accessibilityRole="header">
          Square Color
        </Text>
        <Text style={styles.subtitle}>Is the square white or black?</Text>
      </View>

      <View style={styles.stats}>
        {timed ? (
          <>
            <Stat label="Time" value={formatSeconds(secondsLeft)} />
            <Stat label="Correct" value={correct} />
          </>
        ) : (
          <Stat label="Streak" value={streak} />
        )}
      </View>

      <View style={styles.settings}>
        <Segmented label="Board while guessing">
          {BOARD_MODES.map((mode) => (
            <SegmentButton
              key={mode.value}
              active={boardMode === mode.value}
              onPress={() => changeBoardMode(mode.value)}
              label={mode.label}
              detail={`Best ${bests[bestKey(mode.value, timer)] ?? 0}`}
            />
          ))}
        </Segmented>

        <Segmented label="Game time">
          {TIMERS.map((t) => (
            <SegmentButton
              key={t.value}
              active={timer === t.value}
              onPress={() => changeTimer(t.value)}
              label={t.label}
            />
          ))}
        </Segmented>
      </View>

      {timed && (
        <View
          style={styles.countdown}
          accessibilityRole="progressbar"
          accessibilityLabel="Time left"
          accessibilityValue={{ min: 0, max: timer, now: secondsLeft }}
        >
          <View style={[styles.countdownFill, { width: `${(remainingMs / (timer * 1000)) * 100}%` }]} />
        </View>
      )}

      {runState === 'over' ? (
        <View style={styles.results} accessibilityLiveRegion="polite">
          <Text style={styles.resultsTitle}>Time&apos;s up!</Text>
          <Text style={styles.resultsScore}>{correct}</Text>
          <Text style={styles.resultsDetail}>
            correct in {formatSeconds(timer)} · {total - correct} wrong · {accuracy}% accuracy
          </Text>
          <Text style={styles.resultsBest}>{newRecord ? 'New best!' : `Best: ${best}`}</Text>
          <PrimaryButton label="Play again" onPress={game.restart} />
        </View>
      ) : (
        <>
          <View style={styles.prompt}>
            <Animated.Text
              style={[
                styles.squareName,
                answer && { color: answer.correct ? colors.correct : colors.wrong },
                { transform: [{ translateX: shake }] },
              ]}
              accessibilityLiveRegion="polite"
            >
              {squareName(square)}
            </Animated.Text>

            <Text style={styles.feedback} accessibilityLiveRegion="polite">
              {answer
                ? answer.correct
                  ? 'Correct!'
                  : `Wrong — ${squareName(square)} is ${actual}.`
                : timed && runState === 'ready'
                  ? 'The game clock starts with your first answer.'
                  : ''}
            </Text>

            <View style={styles.choices}>
              <ChoiceButton color="white" answer={answer} onPress={() => guess('white')} />
              <ChoiceButton color="black" answer={answer} onPress={() => guess('black')} />
            </View>
          </View>

          <View style={styles.reveal}>
            {answer ? (
              <>
                <MiniBoard target={square} />
                {!answer.correct && !timed && <PrimaryButton label="Next" onPress={game.next} />}
              </>
            ) : boardMode === 'hidden' ? (
              <BoardPlaceholder />
            ) : (
              <MiniBoard showCoords={boardMode === 'coords'} />
            )}
          </View>
        </>
      )}

      <View style={styles.footer}>
        <Pressable
          accessibilityRole="button"
          hitSlop={8}
          onPress={game.restart}
        >
          <Text style={styles.link}>Restart</Text>
        </Pressable>
        <Pressable accessibilityRole="link" hitSlop={8} onPress={() => Linking.openURL(PRIVACY_URL)}>
          <Text style={styles.link}>Privacy</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

function ChoiceButton({
  color,
  answer,
  onPress,
}: {
  color: SquareColor;
  answer: Answer;
  onPress: () => void;
}) {
  const isWhite = color === 'white';
  const picked = answer?.guess === color;
  return (
    <Pressable
      accessibilityRole="button"
      disabled={!!answer}
      onPress={onPress}
      style={({ pressed }) => [
        styles.choice,
        { backgroundColor: isWhite ? colors.primarySoft : colors.primary },
        answer && !picked && styles.choiceDimmed,
        picked && styles.choicePicked,
        pressed && styles.pressed,
      ]}
    >
      <Text style={[styles.choiceText, { color: isWhite ? colors.primary : colors.light }]}>
        {isWhite ? 'White' : 'Black'}
      </Text>
    </Pressable>
  );
}

function PrimaryButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed]}
    >
      <Text style={styles.primaryButtonText}>{label}</Text>
    </Pressable>
  );
}

function formatSeconds(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: colors.surface },
  content: {
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
    paddingHorizontal: 16,
    paddingVertical: 24,
    gap: 24,
  },
  header: { alignItems: 'center', gap: 4 },
  title: { fontSize: 28, fontWeight: '700', color: colors.primary },
  subtitle: { fontSize: 16, color: colors.muted },
  stats: { flexDirection: 'row', gap: 8 },
  settings: { gap: 16 },
  countdown: { height: 6, borderRadius: 3, backgroundColor: colors.line, overflow: 'hidden' },
  countdownFill: { height: '100%', backgroundColor: colors.primary },
  results: {
    alignItems: 'center',
    gap: 8,
    paddingVertical: 24,
    paddingHorizontal: 16,
    borderRadius: radius,
    backgroundColor: colors.card,
    boxShadow: shadow,
  },
  resultsTitle: { fontSize: 20, fontWeight: '600', color: colors.text },
  resultsScore: {
    fontSize: 88,
    lineHeight: 96,
    fontWeight: '700',
    color: colors.primary,
    fontVariant: ['tabular-nums'],
  },
  resultsDetail: { fontSize: 15, color: colors.muted, textAlign: 'center' },
  resultsBest: { fontSize: 16, fontWeight: '600', color: colors.text, marginBottom: 8 },
  prompt: { alignItems: 'center', gap: 12 },
  squareName: {
    fontSize: 96,
    lineHeight: 104,
    fontWeight: '700',
    fontFamily: monospace,
    color: colors.text,
  },
  feedback: { minHeight: 22, fontSize: 16, fontWeight: '500', color: colors.text, textAlign: 'center' },
  choices: { flexDirection: 'row', gap: 12, alignSelf: 'stretch' },
  choice: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 18,
    paddingHorizontal: 8,
    borderRadius: 12,
  },
  choiceText: { fontSize: 18, fontWeight: '600' },
  choiceDimmed: { opacity: 0.45 },
  choicePicked: { outlineWidth: 3, outlineColor: colors.primary, outlineOffset: 3, outlineStyle: 'solid' },
  pressed: { transform: [{ scale: 0.97 }] },
  reveal: { alignItems: 'center', gap: 12 },
  primaryButton: {
    paddingVertical: 10,
    paddingHorizontal: 24,
    borderRadius: 10,
    backgroundColor: colors.primary,
  },
  primaryButtonText: { fontSize: 16, fontWeight: '600', color: colors.light },
  footer: { flexDirection: 'row', justifyContent: 'center', gap: 24 },
  link: { fontSize: 16, color: colors.muted, textDecorationLine: 'underline' },
});
