import { Platform } from 'react-native';
import { useColorScheme } from '@/components/useColorScheme';
import type { Area } from './model';

const light = {
  bg: '#ffffff', ink: '#121212', mute: '#59626d', rule: '#d3dbe0', pale: '#e3ecf0',
  red: '#e3120b', slate: '#2e6f8e', amber: '#b07800', onInk: '#ffffff',
};
const dark: typeof light = {
  bg: '#10191e', ink: '#eef2f4', mute: '#9fb0bb', rule: '#2a3a43', pale: '#17252d',
  red: '#ff5d52', slate: '#86bdd8', amber: '#ffc23d', onInk: '#10191e',
};
export type Palette = typeof light;

export function useTheme() {
  const c = useColorScheme() === 'dark' ? dark : light;
  const areaColor = (a: Area) => (a === 'money' ? c.red : a === 'family' ? c.slate : a === 'travel' ? c.amber : c.ink);
  return { c, areaColor };
}

export const serif = Platform.select({ ios: 'Georgia', android: 'serif', default: 'Georgia, serif' });
