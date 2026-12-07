import { CircleAlert, CircleCheck } from 'lucide-react-native';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { font, radius, spacing } from '@/constants/theme';
import { makeStyles, useTheme } from '@/theme';

type ToastKind = 'success' | 'error';
interface ToastState {
  id: number;
  kind: ToastKind;
  message: string;
}

const ToastContext = createContext<(kind: ToastKind, message: string) => void>(() => {});

export function ToastProvider({ children }: { children: ReactNode }) {
  const styles = useStyles();
  const { colors } = useTheme();
  const [toast, setToast] = useState<ToastState | null>(null);
  const [opacity] = useState(() => new Animated.Value(0));
  const insets = useSafeAreaInsets();

  const show = useCallback((kind: ToastKind, message: string) => {
    setToast({ id: Date.now(), kind, message });
  }, []);

  useEffect(() => {
    if (!toast) return;
    opacity.setValue(0);
    Animated.timing(opacity, { toValue: 1, duration: 160, useNativeDriver: true }).start();
    const timer = setTimeout(() => {
      Animated.timing(opacity, { toValue: 0, duration: 200, useNativeDriver: true }).start(() =>
        setToast((t) => (t?.id === toast.id ? null : t)),
      );
    }, (toast.kind === 'error' ? 3500 : 2200) + (splitMessage(toast.message).detail ? 1500 : 0));
    return () => clearTimeout(timer);
  }, [toast, opacity]);

  const Icon = toast?.kind === 'error' ? CircleAlert : CircleCheck;
  const tint = toast?.kind === 'error' ? colors.danger : colors.accent;
  const tintBg = toast?.kind === 'error' ? colors.dangerMuted : colors.accentMuted;
  const parts = toast ? splitMessage(toast.message) : null;

  return (
    <ToastContext.Provider value={show}>
      {children}
      {toast && (
        <Animated.View
          pointerEvents="none"
          accessibilityLiveRegion="polite"
          style={[styles.toast, { bottom: insets.bottom + 88, opacity }]}
        >
          <View style={[styles.stripe, { backgroundColor: tint }]} />
          <View style={[styles.iconWrap, { backgroundColor: tintBg }]}>
            <Icon size={18} color={tint} />
          </View>
          <View style={styles.texts}>
            <Text style={styles.title}>{parts?.title}</Text>
            {parts?.detail ? <Text style={styles.detail}>{parts.detail}</Text> : null}
          </View>
        </Animated.View>
      )}
    </ToastContext.Provider>
  );
}

function splitMessage(message: string): { title: string; detail: string | null } {
  const i = message.indexOf('. ');
  if (i < 0) return { title: message, detail: null };
  return { title: message.slice(0, i + 1), detail: message.slice(i + 2) };
}

export function useToast() {
  const show = useContext(ToastContext);
  return {
    success: (message: string) => show('success', message),
    error: (message: string) => show('error', message),
  };
}

const useStyles = makeStyles((colors) => ({
  toast: {
    position: 'absolute',
    left: spacing.lg,
    right: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.surfaceElevated,
    borderColor: colors.borderStrong,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radius.lg,
    paddingVertical: spacing.md,
    paddingLeft: spacing.lg,
    paddingRight: spacing.lg,
    overflow: 'hidden',
    elevation: 6,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
  },
  stripe: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 4 },
  iconWrap: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  texts: { flex: 1, gap: 2 },
  title: { color: colors.text, fontSize: font.md, fontWeight: '600' },
  detail: { color: colors.textMuted, fontSize: font.sm, lineHeight: 19 },
}));
