import { useCallback, useEffect, useEffectEvent, useRef, useState } from 'react';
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
import { Square, SquareColor, randomSquare, squareColor, squareName } from './squares';
import { load, save } from './storage';
import { colors, monospace, radius, shadow } from './theme';

const PRIVACY_URL = 'https://chess-square-color-ten.vercel.app/privacy/';

// How long an answer stays on screen before the next square.
const AUTO_NEXT_MS = 700;
const TIMED_CORRECT_NEXT_MS = 250;
const TIMED_WRONG_NEXT_MS = 900;

// Untimed bests are keyed by board mode ("hidden"), timed ones by mode and seconds ("hidden:60").
const BESTS_KEY = 'square-color:best-streaks';
const BOARD_MODE_KEY = 'square-color:board-mode';
// Current untimed streak per board mode, kept across mode switches and app restarts.
const STREAKS_KEY = 'square-color:streaks';
const TIMER_KEY = 'square-color:timer';

type Answer = { guess: SquareColor; correct: boolean } | null;

// What the board shows while the player is still guessing.
type BoardMode = 'hidden' | 'coords' | 'plain';

const BOARD_MODES: { value: BoardMode; label: string }[] = [
  { value: 'hidden', label: 'No board' },
  { value: 'coords', label: 'With notation' },
  { value: 'plain', label: 'No notation' },
];

// Challenge length in seconds; 0 means no timer.
const TIMERS: { value: number; label: string }[] = [
  { value: 0, label: 'Off' },
  { value: 30, label: '30s' },
  { value: 60, label: '1 min' },
  { value: 120, label: '2 min' },
];

// "ready": timer waits for the first answer; "over": time ran out, results are shown.
type RunState = 'ready' | 'running' | 'over';

type Bests = Record<string, number>;
type Streaks = Record<BoardMode, number>;

function bestKey(mode: BoardMode, timer: number): string {
  return timer ? `${mode}:${timer}` : mode;
}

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
  const streaks: Streaks = { hidden: 0, coords: 0, plain: 0 };
  try {
    const saved = JSON.parse(load(STREAKS_KEY) ?? '{}');
    for (const { value } of BOARD_MODES) streaks[value] = Number(saved?.[value]) || 0;
  } catch {
    // Corrupted value — start from zero.
  }
  return streaks;
}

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
  const [square, setSquare] = useState<Square>(() => randomSquare());
  const [answer, setAnswer] = useState<Answer>(null);
  const [correct, setCorrect] = useState(0);
  const [total, setTotal] = useState(0);
  const [streaks, setStreaks] = useState(loadStreaks);
  const [bests, setBests] = useState(loadBests);
  const [boardMode, setBoardMode] = useState<BoardMode>(loadBoardMode);
  const [timer, setTimer] = useState(loadTimer);
  const [runState, setRunState] = useState<RunState>('ready');
  const [endsAt, setEndsAt] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const [newRecord, setNewRecord] = useState(false);
  const reduceMotion = useReduceMotion();

  const best = bests[bestKey(boardMode, timer)] ?? 0;
  const streak = streaks[boardMode];
  const timed = timer > 0;
  const remainingMs =
    runState === 'running' ? Math.max(0, endsAt - now) : runState === 'over' ? 0 : timer * 1000;

  const updateBest = useCallback(
    (key: string, value: number): boolean => {
      if (value <= (bests[key] ?? 0)) return false;
      const updated = { ...bests, [key]: value };
      setBests(updated);
      save(BESTS_KEY, JSON.stringify(updated));
      return true;
    },
    [bests]
  );

  const setStreak = useCallback(
    (value: number) => {
      const updated = { ...streaks, [boardMode]: value };
      setStreaks(updated);
      save(STREAKS_KEY, JSON.stringify(updated));
    },
    [streaks, boardMode]
  );

  const next = useCallback(() => {
    setSquare((prev) => randomSquare(prev));
    setAnswer(null);
  }, []);

  // Back to a fresh timed session: clears the score and puts the challenge back in "ready".
  // The saved untimed streaks are left alone.
  const restart = useCallback(() => {
    setCorrect(0);
    setTotal(0);
    setRunState('ready');
    setNewRecord(false);
    next();
  }, [next]);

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
    if (mode === boardMode) return;
    setBoardMode(mode);
    save(BOARD_MODE_KEY, mode);
    // Timed bests are per board mode, so switching starts a new challenge. Untimed streaks are
    // kept per mode, so the new mode simply shows its own saved streak.
    if (timed) restart();
  };

  const changeTimer = (value: number) => {
    scrollToEnd();
    if (value === timer) return;
    setTimer(value);
    save(TIMER_KEY, String(value));
    restart();
  };

  const guess = (color: SquareColor) => {
    if (answer || runState === 'over') return;
    const isCorrect = squareColor(square) === color;

    if (timed && runState === 'ready') {
      const start = Date.now();
      setRunState('running');
      setEndsAt(start + timer * 1000);
      setNow(start);
    }

    setAnswer({ guess: color, correct: isCorrect });
    setTotal((t) => t + 1);
    if (isCorrect) setCorrect((c) => c + 1);
    if (!timed) {
      const newStreak = isCorrect ? streak + 1 : 0;
      setStreak(newStreak);
      updateBest(bestKey(boardMode, 0), newStreak);
    }
    scrollToEnd();
  };

  // Time's up: show results and record the score. An effect event, so the interval below always
  // sees the latest score without restarting.
  const finishRun = useEffectEvent(() => {
    setRunState('over');
    setAnswer(null);
    setNewRecord(updateBest(bestKey(boardMode, timer), correct));
  });

  // Tick the countdown while a challenge is running.
  useEffect(() => {
    if (runState !== 'running') return;
    const id = setInterval(() => {
      const time = Date.now();
      setNow(time);
      if (time >= endsAt) finishRun();
    }, 100);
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
    const id = setTimeout(next, delay);
    return () => clearTimeout(id);
  }, [answer, runState, timed, next]);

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
          <PrimaryButton label="Play again" onPress={restart} />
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
                {!answer.correct && !timed && <PrimaryButton label="Next" onPress={next} />}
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
          onPress={() => {
            if (timed) restart();
            else {
              setStreak(0);
              next();
            }
          }}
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
