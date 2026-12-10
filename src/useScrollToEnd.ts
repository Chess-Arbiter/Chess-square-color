import { useCallback, useEffect, useRef } from 'react';
import type { LayoutChangeEvent, NativeScrollEvent, NativeSyntheticEvent, ScrollViewInstance } from 'react-native';

// Native scrollToEnd({ animated: true }) has a fixed, quick duration, so the scroll is animated
// here frame by frame instead.
const DURATION_MS = 650;
// How long after a tap a content size change still re-targets the scroll, because the new layout
// may not be measured yet when the tap is handled.
const PENDING_MS = 500;

const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

// Smoothly scrolls a ScrollView to its end. Spread `scrollProps` onto the ScrollView.
export function useScrollToEnd(reduceMotion: boolean) {
  const ref = useRef<ScrollViewInstance>(null);
  const offset = useRef(0);
  const viewportHeight = useRef(0);
  const contentHeight = useRef(0);
  const frame = useRef<number | null>(null);
  const target = useRef<number | null>(null);
  const pendingUntil = useRef(0);

  const cancel = useCallback(() => {
    if (frame.current !== null) cancelAnimationFrame(frame.current);
    frame.current = null;
    target.current = null;
  }, []);

  useEffect(() => cancel, [cancel]);

  const animateToEnd = useCallback(() => {
    const end = Math.max(0, contentHeight.current - viewportHeight.current);
    if (end === target.current) return; // already heading there
    cancel();
    const from = offset.current;
    if (Math.abs(end - from) < 1) return;
    if (reduceMotion) {
      ref.current?.scrollTo({ y: end, animated: false });
      return;
    }
    target.current = end;
    const start = Date.now();
    const step = () => {
      const t = Math.min(1, (Date.now() - start) / DURATION_MS);
      ref.current?.scrollTo({ y: from + (end - from) * easeInOutCubic(t), animated: false });
      if (t < 1) frame.current = requestAnimationFrame(step);
      else {
        frame.current = null;
        target.current = null;
      }
    };
    frame.current = requestAnimationFrame(step);
  }, [cancel, reduceMotion]);

  const scrollToEnd = useCallback(() => {
    pendingUntil.current = Date.now() + PENDING_MS;
    requestAnimationFrame(animateToEnd);
  }, [animateToEnd]);

  const scrollProps = {
    ref,
    scrollEventThrottle: 16,
    onScroll: (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      offset.current = e.nativeEvent.contentOffset.y;
    },
    onLayout: (e: LayoutChangeEvent) => {
      viewportHeight.current = e.nativeEvent.layout.height;
    },
    onContentSizeChange: (_width: number, height: number) => {
      contentHeight.current = height;
      if (Date.now() < pendingUntil.current) animateToEnd();
    },
    // Don't fight the player's own scrolling.
    onScrollBeginDrag: () => {
      pendingUntil.current = 0;
      cancel();
    },
  };

  return { scrollToEnd, scrollProps };
}
