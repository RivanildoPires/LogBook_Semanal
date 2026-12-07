import { useSQLiteContext } from 'expo-sqlite';
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { StyleSheet, useColorScheme } from 'react-native';
import { STATUS_LABELS } from '@/constants/activity';
import { darkColors, lightColors, type ThemeColors } from '@/constants/theme';
import { getSettingSync, setSetting } from '@/database/repositories/settingsRepository';
import type { ActivityStatus } from '@/types/activity';
import { AppError } from '@/types/errors';

export type ThemePreference = 'dark' | 'light' | 'system';
export type ColorScheme = 'dark' | 'light';

const THEME_KEY = 'theme';
const isPreference = (v: unknown): v is ThemePreference => v === 'dark' || v === 'light' || v === 'system';

interface ThemeValue {
  colors: ThemeColors;
  scheme: ColorScheme;
  preference: ThemePreference;
  setPreference: (p: ThemePreference) => Promise<void>;
}

const ThemeContext = createContext<ThemeValue>({
  colors: darkColors,
  scheme: 'dark',
  preference: 'dark',
  setPreference: async () => {},
});

export function ThemeProvider({ children }: { children: ReactNode }) {
  const db = useSQLiteContext();
  const system = useColorScheme();
  const [preference, setPref] = useState<ThemePreference>(() => {
    try {
      const saved = getSettingSync(db, THEME_KEY);
      return isPreference(saved) ? saved : 'dark';
    } catch {
      return 'dark';
    }
  });

  const setPreference = useCallback(
    async (p: ThemePreference) => {
      const previous = preference;
      setPref(p);
      try {
        await setSetting(db, THEME_KEY, p);
      } catch (error) {
        setPref(previous);
        console.error('[theme] setPreference', error);
        throw new AppError('Não foi possível salvar a preferência de tema.', error);
      }
    },
    [db, preference],
  );

  const scheme: ColorScheme = preference === 'system' ? (system === 'light' ? 'light' : 'dark') : preference;
  const value = useMemo<ThemeValue>(
    () => ({ colors: scheme === 'light' ? lightColors : darkColors, scheme, preference, setPreference }),
    [scheme, preference, setPreference],
  );
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  return useContext(ThemeContext);
}

type StylesInput = Parameters<typeof StyleSheet.create>[0];

export function makeStyles<S extends StylesInput>(
  factory: (colors: ThemeColors) => S & StylesInput,
) {
  const cache = new WeakMap<ThemeColors, Readonly<S>>();
  return function useStyles(): Readonly<S> {
    const { colors } = useTheme();
    let styles = cache.get(colors);
    if (!styles) {
      styles = StyleSheet.create<S>(factory(colors));
      cache.set(colors, styles);
    }
    return styles;
  };
}

export interface StatusStyle {
  label: string;
  color: string;
  background: string;
  text: string;
}

const STATUS_TOKENS: Record<ActivityStatus, 'info' | 'success' | 'warning' | 'danger'> = {
  planned: 'info',
  completed: 'success',
  partial: 'warning',
  missed: 'danger',
};

export function statusStyles(colors: ThemeColors): Record<ActivityStatus, StatusStyle> {
  const build = (s: ActivityStatus): StatusStyle => {
    const t = STATUS_TOKENS[s];
    return {
      label: STATUS_LABELS[s],
      color: colors[t],
      background: colors[`${t}Muted`],
      text: colors[`${t}Text`],
    };
  };
  return { planned: build('planned'), completed: build('completed'), partial: build('partial'), missed: build('missed') };
}

export function useStatusMeta() {
  const { colors } = useTheme();
  return useMemo(() => statusStyles(colors), [colors]);
}
