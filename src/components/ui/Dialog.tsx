import { CircleAlert, CircleCheck, Info, TriangleAlert, type LucideIcon } from 'lucide-react-native';
import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { font, radius, spacing } from '@/constants/theme';
import { makeStyles, useTheme } from '@/theme';

export type DialogTone = 'danger' | 'warning' | 'info' | 'success';

export interface DialogDetail {
  label: string;
  value: string;
}

export interface DialogOptions {
  title: string;
  message?: string;
  tone?: DialogTone;
  icon?: LucideIcon;
  details?: DialogDetail[];
  items?: string[];
  note?: string;
  confirmLabel?: string;
  cancelLabel?: string | null;
}

interface OpenDialog extends DialogOptions {
  id: number;
}

interface DialogApi {
  confirm: (options: DialogOptions) => Promise<boolean>;
  alert: (options: Omit<DialogOptions, 'cancelLabel'>) => Promise<void>;
}

const DialogContext = createContext<DialogApi | null>(null);

const TONE_ICON: Record<DialogTone, LucideIcon> = {
  danger: TriangleAlert,
  warning: CircleAlert,
  info: Info,
  success: CircleCheck,
};

export function DialogProvider({ children }: { children: ReactNode }) {
  const [dialog, setDialog] = useState<OpenDialog | null>(null);
  const resolver = useRef<((ok: boolean) => void) | null>(null);

  const close = useCallback((ok: boolean) => {
    resolver.current?.(ok);
    resolver.current = null;
    setDialog(null);
  }, []);

  const api = useMemo<DialogApi>(() => {
    const confirm = (options: DialogOptions) =>
      new Promise<boolean>((resolve) => {
        resolver.current?.(false);
        resolver.current = resolve;
        setDialog({ ...options, id: Date.now() });
      });
    return {
      confirm,
      alert: async (options) => {
        await confirm({
          confirmLabel: 'Entendi',
          ...options,
          cancelLabel: null,
        });
      },
    };
  }, []);

  return (
    <DialogContext.Provider value={api}>
      {children}
      {dialog && <DialogView key={dialog.id} dialog={dialog} onClose={close} />}
    </DialogContext.Provider>
  );
}

export function useDialog(): DialogApi {
  const api = useContext(DialogContext);
  if (!api) throw new Error('useDialog must be used inside DialogProvider');
  return api;
}

function DialogView({ dialog, onClose }: { dialog: OpenDialog; onClose: (ok: boolean) => void }) {
  const styles = useStyles();
  const { colors } = useTheme();
  const tone = dialog.tone ?? 'info';
  const Icon = dialog.icon ?? TONE_ICON[tone];
  const palette = {
    danger: {
      fg: colors.danger,
      text: colors.dangerText,
      bg: colors.dangerMuted,
    },
    warning: {
      fg: colors.warning,
      text: colors.warningText,
      bg: colors.warningMuted,
    },
    info: { fg: colors.accent, text: colors.accent, bg: colors.accentMuted },
    success: {
      fg: colors.success,
      text: colors.successText,
      bg: colors.successMuted,
    },
  }[tone];
  const cancelLabel = dialog.cancelLabel === undefined ? 'Cancelar' : dialog.cancelLabel;
  const confirmLabel = dialog.confirmLabel ?? 'Confirmar';
  const confirmBg = tone === 'danger' ? colors.danger : colors.accent;

  return (
    <Modal visible transparent animationType="fade" statusBarTranslucent onRequestClose={() => onClose(false)}>
      <Pressable style={styles.backdrop} onPress={() => onClose(false)} accessibilityLabel="Fechar">
        <Pressable style={styles.card} onPress={() => {}} accessibilityViewIsModal>
          <ScrollView bounces={false} contentContainerStyle={styles.scroll} style={styles.scrollArea}>
            <View style={[styles.iconWrap, { backgroundColor: palette.bg }]}>
              <Icon size={24} color={palette.fg} />
            </View>
            <Text style={styles.title} accessibilityRole="header">
              {dialog.title}
            </Text>
            {dialog.message ? <Text style={styles.message}>{dialog.message}</Text> : null}

            {dialog.details?.length ? (
              <View style={styles.details}>
                {dialog.details.map((d, i) => (
                  <View key={d.label} style={[styles.detailRow, i > 0 && styles.detailDivider]}>
                    <Text style={styles.detailLabel}>{d.label}</Text>
                    <Text style={styles.detailValue} numberOfLines={2}>
                      {d.value}
                    </Text>
                  </View>
                ))}
              </View>
            ) : null}

            {dialog.items?.length ? (
              <View style={styles.items}>
                {dialog.items.map((item, i) => (
                  <View key={i} style={styles.itemRow}>
                    <View style={[styles.bullet, { backgroundColor: palette.fg }]} />
                    <Text style={styles.itemText}>{item}</Text>
                  </View>
                ))}
              </View>
            ) : null}

            {dialog.note ? (
              <View style={[styles.note, { backgroundColor: palette.bg }]}>
                <Text style={[styles.noteText, { color: palette.text }]}>{dialog.note}</Text>
              </View>
            ) : null}
          </ScrollView>

          <View style={styles.actions}>
            {cancelLabel !== null && (
              <Pressable
                accessibilityRole="button"
                onPress={() => onClose(false)}
                style={({ pressed }) => [styles.button, styles.cancel, pressed && styles.pressed]}
              >
                <Text style={styles.cancelText}>{cancelLabel}</Text>
              </Pressable>
            )}
            <Pressable
              accessibilityRole="button"
              onPress={() => onClose(true)}
              style={({ pressed }) => [styles.button, { backgroundColor: confirmBg }, pressed && styles.pressed]}
            >
              <Text style={styles.confirmText}>{confirmLabel}</Text>
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const useStyles = makeStyles((colors) => ({
  backdrop: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: 'center',
    padding: spacing.lg,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    maxHeight: '85%',
    overflow: 'hidden',
  },
  scrollArea: { flexGrow: 0 },
  scroll: {
    padding: spacing.lg,
    paddingBottom: spacing.md,
    gap: spacing.sm,
    alignItems: 'stretch',
  },
  iconWrap: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    marginBottom: spacing.xs,
  },
  title: {
    color: colors.text,
    fontSize: font.lg,
    fontWeight: '700',
    textAlign: 'center',
  },
  message: {
    color: colors.textMuted,
    fontSize: font.md,
    lineHeight: 21,
    textAlign: 'center',
  },
  details: {
    marginTop: spacing.sm,
    backgroundColor: colors.input,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: 10,
  },
  detailDivider: { borderTopWidth: 1, borderTopColor: colors.border },
  detailLabel: { color: colors.textMuted, fontSize: font.sm },
  detailValue: {
    color: colors.text,
    fontSize: font.sm,
    fontWeight: '600',
    flexShrink: 1,
    textAlign: 'right',
  },
  items: { marginTop: spacing.xs, gap: 6 },
  itemRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  bullet: { width: 6, height: 6, borderRadius: 3, marginTop: 7 },
  itemText: { flex: 1, color: colors.text, fontSize: font.sm, lineHeight: 19 },
  note: {
    marginTop: spacing.sm,
    borderRadius: radius.md,
    paddingVertical: 10,
    paddingHorizontal: spacing.md,
  },
  noteText: { fontSize: font.sm, lineHeight: 19, fontWeight: '500' },
  actions: {
    flexDirection: 'row',
    gap: spacing.sm,
    padding: spacing.lg,
    paddingTop: spacing.sm,
  },
  button: {
    flex: 1,
    minHeight: 46,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
  },
  cancel: { backgroundColor: colors.surfaceElevated },
  pressed: { opacity: 0.8 },
  cancelText: { color: colors.text, fontSize: font.md, fontWeight: '600' },
  confirmText: { color: colors.onAccent, fontSize: font.md, fontWeight: '700' },
}));
