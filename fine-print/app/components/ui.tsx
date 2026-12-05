import { type ReactNode } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, View, type TextStyle, type ViewStyle } from 'react-native';
import { serif, useTheme } from '@/lib/theme';

export function Button({ label, onPress, ghost, disabled, busy, style }: {
  label: string; onPress: () => void; ghost?: boolean; disabled?: boolean; busy?: boolean; style?: ViewStyle;
}) {
  const { c } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled || busy}
      style={({ pressed }) => [
        s.btn,
        ghost ? { borderColor: c.rule, backgroundColor: 'transparent' } : { borderColor: c.ink, backgroundColor: c.ink },
        { opacity: disabled ? 0.5 : pressed ? 0.75 : 1 },
        style,
      ]}>
      {busy ? <ActivityIndicator color={ghost ? c.ink : c.onInk} /> : (
        <Text style={[s.btnText, { color: ghost ? c.ink : c.onInk }]}>{label}</Text>
      )}
    </Pressable>
  );
}

export function Chip({ label, on, onPress, color }: { label: string; on: boolean; onPress: () => void; color?: string }) {
  const { c } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      onPress={onPress}
      style={[s.chip, on ? { backgroundColor: c.ink, borderColor: c.ink } : { borderColor: c.rule }]}>
      {color ? <View style={[s.dot, { backgroundColor: color }]} /> : null}
      <Text style={{ color: on ? c.onInk : c.ink, fontSize: 14, fontWeight: '500' }}>{label}</Text>
    </Pressable>
  );
}

export function H1({ children, style }: { children: ReactNode; style?: TextStyle }) {
  const { c } = useTheme();
  return <Text style={[{ fontFamily: serif, fontWeight: '600', fontSize: 26, color: c.ink, marginBottom: 6 }, style]}>{children}</Text>;
}
export function P({ children, mute, style }: { children: ReactNode; mute?: boolean; style?: TextStyle }) {
  const { c } = useTheme();
  return <Text style={[{ fontSize: mute ? 14 : 16, lineHeight: mute ? 20 : 23, color: mute ? c.mute : c.ink }, style]}>{children}</Text>;
}

/** A bottom sheet for calendar choices and drafts. */
export function Sheet({ visible, onClose, title, children }: { visible: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const { c } = useTheme();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={s.scrim} onPress={onClose} accessibilityLabel="Close" />
      <View style={[s.sheet, { backgroundColor: c.bg, borderTopColor: c.red }]}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 10 }}>
          <H1>{title}</H1>
          {children}
          <Button label="Close" ghost onPress={onClose} />
        </ScrollView>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  btn: { minHeight: 44, paddingHorizontal: 16, borderRadius: 2, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  btnText: { fontSize: 15, fontWeight: '500' },
  chip: { flexDirection: 'row', alignItems: 'center', minHeight: 38, paddingHorizontal: 14, borderRadius: 19, borderWidth: 1, marginRight: 8 },
  dot: { width: 8, height: 8, borderRadius: 4, marginRight: 6 },
  scrim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)' },
  sheet: { maxHeight: '85%', padding: 20, paddingBottom: 36, borderTopWidth: 4 },
});
