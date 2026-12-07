import { useState, type ComponentProps } from 'react';
import { TextInput } from 'react-native';
import { font, radius, spacing } from '@/constants/theme';
import { makeStyles, useTheme } from '@/theme';
import { useEnsureFocusedVisible } from './KeyboardAwareScroll';

type Props = ComponentProps<typeof TextInput> & {
  invalid?: boolean;
};

export function TextField({ invalid, multiline, style, onFocus, onBlur, onContentSizeChange, ...rest }: Props) {
  const [focused, setFocused] = useState(false);
  const ensureVisible = useEnsureFocusedVisible();
  const { colors, scheme } = useTheme();
  const input = useInputStyles();
  return (
    <TextInput
      placeholderTextColor={colors.textFaint}
      selectionColor={colors.accent}
      cursorColor={colors.accent}
      keyboardAppearance={scheme}
      multiline={multiline}
      textAlignVertical={multiline ? 'top' : 'center'}
      onFocus={(e) => {
        setFocused(true);
        ensureVisible?.();
        onFocus?.(e);
      }}
      onContentSizeChange={(e) => {
        if (multiline && focused) ensureVisible?.();
        onContentSizeChange?.(e);
      }}
      onBlur={(e) => {
        setFocused(false);
        onBlur?.(e);
      }}
      style={[
        input.base,
        multiline && input.multiline,
        focused && input.focused,
        invalid && input.invalid,
        style,
      ]}
      {...rest}
    />
  );
}

export const useInputStyles = makeStyles((colors) => ({
  base: {
    minHeight: 52,
    backgroundColor: colors.input,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: spacing.lg,
    color: colors.text,
    fontSize: font.lg,
  },
  multiline: { minHeight: 92, paddingTop: spacing.md, paddingBottom: spacing.md },
  focused: { borderColor: colors.text, borderWidth: 1.5 },
  invalid: { borderColor: colors.danger },
}));
