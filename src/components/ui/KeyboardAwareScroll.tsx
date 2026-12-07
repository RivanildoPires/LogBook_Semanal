import { useHeaderHeight } from 'expo-router/react-navigation';
import { createContext, useCallback, useContext, useEffect, useRef, type ReactNode } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  ScrollView,
  StyleSheet,
  TextInput,
  type ScrollViewInstance,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

const MARGIN = 24;
const SETTLE_MS = 90;

const EnsureVisibleContext = createContext<(() => void) | null>(null);

export function useEnsureFocusedVisible() {
  return useContext(EnsureVisibleContext);
}

interface Props {
  children: ReactNode;
  contentContainerStyle?: StyleProp<ViewStyle>;
}

export function KeyboardAwareScroll({ children, contentContainerStyle }: Props) {
  const headerHeight = useHeaderHeight();
  const scrollRef = useRef<ScrollViewInstance>(null);
  const scrollY = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const ensureFocusedVisible = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const input = TextInput.State.currentlyFocusedInput();
      const keyboard = Keyboard.metrics();
      if (!input || !keyboard || !Keyboard.isVisible()) return;
      input.measureInWindow((_x, y, _w, height) => {
        const overflow = y + height + MARGIN - keyboard.screenY;
        if (overflow > 0) {
          scrollRef.current?.scrollTo({ y: scrollY.current + overflow, animated: true });
        }
      });
    }, SETTLE_MS);
  }, []);

  useEffect(() => {
    const sub = Keyboard.addListener('keyboardDidShow', ensureFocusedVisible);
    return () => {
      sub.remove();
      if (timer.current) clearTimeout(timer.current);
    };
  }, [ensureFocusedVisible]);

  return (
    <EnsureVisibleContext.Provider value={ensureFocusedVisible}>
      <KeyboardAvoidingView style={styles.flex} behavior="padding" keyboardVerticalOffset={headerHeight}>
        <ScrollView
          ref={scrollRef}
          style={styles.flex}
          contentContainerStyle={contentContainerStyle}
          keyboardShouldPersistTaps="handled"
          onScroll={(e) => {
            scrollY.current = e.nativeEvent.contentOffset.y;
          }}
          scrollEventThrottle={16}
        >
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
    </EnsureVisibleContext.Provider>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
});
