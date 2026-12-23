import React from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  StyleProp,
  ViewStyle,
} from 'react-native';
import type { LucideIcon } from 'lucide-react-native';
import ChevronLeft from 'lucide-react-native/icons/chevron-left';

export const ink = '#142e29',
  green = '#085c50',
  muted = '#576f68',
  line = '#dce5df',
  paper = '#fafbf8';
export const ui = StyleSheet.create({
  screen: { flex: 1, backgroundColor: paper },
  body: {
    width: '100%',
    maxWidth: 620,
    alignSelf: 'center',
    paddingHorizontal: 22,
    paddingBottom: 30,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  spread: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  center: { alignItems: 'center', justifyContent: 'center' },
  fill: { flex: 1 },
  text: { color: ink, fontSize: 16, lineHeight: 22, fontWeight: '600' },
  subtitle: { color: muted, fontSize: 15, lineHeight: 22 },
  note: { color: muted, fontSize: 13, lineHeight: 19 },
  link: { fontSize: 15, fontWeight: '600', color: green },
  heading: { fontSize: 21, fontWeight: '700', letterSpacing: -0.6, color: ink },
  nav: { paddingVertical: 12, marginBottom: 10 },
  surface: {
    borderWidth: 1,
    borderColor: line,
    borderRadius: 20,
    backgroundColor: 'white',
    padding: 16,
    gap: 14,
  },
  primary: {
    backgroundColor: green,
    minHeight: 54,
    borderRadius: 15,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingHorizontal: 12,
  },
  primaryText: { color: '#fff', fontWeight: '700', fontSize: 16 },
  icon: {
    borderWidth: 1,
    borderColor: line,
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'white',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.62 },
  label: { fontWeight: '600', color: ink, fontSize: 14 },
  input: {
    borderColor: '#d2ded8',
    borderWidth: 1,
    borderRadius: 11,
    paddingHorizontal: 12,
    paddingVertical: 11,
    minHeight: 46,
    fontSize: 16,
    color: ink,
    backgroundColor: 'white',
  },
});
type Action = {
  label: string;
  onPress: () => void;
  icon: LucideIcon;
  style?: StyleProp<ViewStyle>;
};
export function Round({ label, onPress, icon: Icon, style }: Action) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={3}
      onPress={onPress}
      style={({ pressed }) => [ui.icon, style, pressed && ui.pressed]}
    >
      <Icon color={ink} size={21} strokeWidth={1.8} />
    </Pressable>
  );
}
export function Button({ label, onPress, icon: Icon, style }: Action) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [ui.primary, style, pressed && ui.pressed]}
    >
      <Icon color="white" size={20} />
      <Text style={ui.primaryText}>{label}</Text>
    </Pressable>
  );
}
export function Nav({
  title,
  back,
  action,
}: {
  title: string;
  back: () => void;
  action?: React.ReactNode;
}) {
  return (
    <View style={[ui.row, ui.nav]}>
      <Round icon={ChevronLeft} label="Back" onPress={back} />
      <Text style={[ui.heading, ui.fill]}>{title}</Text>
      {action}
    </View>
  );
}
