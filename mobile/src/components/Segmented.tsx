import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, shadow } from '../theme';

export function Segmented({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={styles.setting} accessibilityRole="radiogroup" accessibilityLabel={label}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.segmented}>{children}</View>
    </View>
  );
}

export function SegmentButton({
  active,
  onPress,
  label,
  detail,
}: {
  active: boolean;
  onPress: () => void;
  label: string;
  detail?: string;
}) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: active }}
      onPress={onPress}
      style={[styles.button, active && styles.active]}
    >
      <Text style={[styles.buttonText, active && styles.activeText]}>{label}</Text>
      {detail !== undefined && <Text style={[styles.detail, active && styles.activeText]}>{detail}</Text>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  setting: { alignItems: 'center', gap: 6 },
  label: {
    fontSize: 12,
    color: colors.muted,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  segmented: {
    flexDirection: 'row',
    alignSelf: 'stretch',
    padding: 4,
    gap: 4,
    borderRadius: 12,
    backgroundColor: colors.card,
    boxShadow: shadow,
  },
  button: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    paddingVertical: 8,
    paddingHorizontal: 4,
    borderRadius: 8,
  },
  active: { backgroundColor: colors.primary },
  buttonText: { fontSize: 14, fontWeight: '500', color: colors.muted, textAlign: 'center' },
  detail: { fontSize: 12, color: colors.muted, opacity: 0.8, fontVariant: ['tabular-nums'] },
  activeText: { color: colors.light },
});
