import { DarkTheme, DefaultTheme, Stack, ThemeProvider as NavigationThemeProvider } from 'expo-router';
import { SQLiteProvider } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';
import { Suspense, useMemo } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { ReminderScheduler } from '@/components/ReminderScheduler';
import { DialogProvider } from '@/components/ui/Dialog';
import { ToastProvider } from '@/components/ui/Toast';
import { DATABASE_NAME, initDatabase } from '@/database/connection';
import { makeStyles, ThemeProvider, useTheme } from '@/theme';

export { ErrorBoundary } from 'expo-router';

function Loading() {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <View style={styles.loading}>
      <ActivityIndicator color={colors.accent} />
    </View>
  );
}

function ThemedApp() {
  const { colors, scheme } = useTheme();
  const navigationTheme = useMemo(() => {
    const base = scheme === 'light' ? DefaultTheme : DarkTheme;
    return {
      ...base,
      colors: {
        ...base.colors,
        primary: colors.accent,
        background: colors.background,
        card: colors.background,
        text: colors.text,
        border: colors.border,
      },
    };
  }, [colors, scheme]);

  return (
    <NavigationThemeProvider value={navigationTheme}>
      <StatusBar style={scheme === 'light' ? 'dark' : 'light'} />
      <ReminderScheduler />
      <ToastProvider>
        <DialogProvider>
          <Stack
            screenOptions={{
              headerStyle: { backgroundColor: colors.background },
              headerTintColor: colors.text,
              headerShadowVisible: false,
              contentStyle: { backgroundColor: colors.background },
            }}
          >
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
            <Stack.Screen name="atividades/criar" options={{ title: 'Nova atividade', presentation: 'modal' }} />
            <Stack.Screen name="atividades/[id]" options={{ title: 'Editar atividade', presentation: 'modal' }} />
            <Stack.Screen name="semanas/index" options={{ title: 'Semanas' }} />
            <Stack.Screen name="semanas/[inicio]" options={{ title: 'Semana' }} />
            <Stack.Screen name="registro/[id]" options={{ title: 'Detalhes do registro' }} />
            <Stack.Screen name="planejamento/[inicio]" options={{ title: 'Planejar semana', presentation: 'modal' }} />
          </Stack>
        </DialogProvider>
      </ToastProvider>
    </NavigationThemeProvider>
  );
}

export default function RootLayout() {
  return (
    <Suspense fallback={<Loading />}>
      <SQLiteProvider databaseName={DATABASE_NAME} onInit={initDatabase} useSuspense>
        <ThemeProvider>
          <ThemedApp />
        </ThemeProvider>
      </SQLiteProvider>
    </Suspense>
  );
}

const useStyles = makeStyles((colors) => ({
  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
  },
}));
