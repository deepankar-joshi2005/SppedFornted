import AsyncStorage from '@react-native-async-storage/async-storage';
import { ThemeMode } from '../theme/theme';

const KEY = 'speed_theme_mode';

export async function loadThemeMode(): Promise<ThemeMode> {
  try {
    return (await AsyncStorage.getItem(KEY)) === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

export async function saveThemeMode(mode: ThemeMode): Promise<void> {
  try {
    await AsyncStorage.setItem(KEY, mode);
  } catch {
    // best-effort — the choice just won't survive a restart
  }
}
