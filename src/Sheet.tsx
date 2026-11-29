import { useMemo, type ReactNode } from 'react';
import { PanResponder, Pressable, ScrollView, View } from 'react-native';
import { colors } from './theme';

/** How far the handle has to be pulled down to close the sheet. */
const CLOSE_AFTER_PX = 60;

/**
 * A panel that rises from the bottom of the screen above its content, with a grab handle. With `onClose`, a tap
 * outside the panel, a tap on the handle or pulling the handle down closes it.
 */
export function Sheet({ children, onClose }: { children: ReactNode; onClose?: () => void }) {
  const drag = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => !!onClose,
        onPanResponderRelease: (_, move) => {
          // a tap (hardly moved) or a pull down closes; a small wiggle does not
          if (Math.abs(move.dy) < 8 || move.dy > CLOSE_AFTER_PX) onClose?.();
        },
      }),
    [onClose],
  );

  return (
    <>
      {onClose && (
        <Pressable
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close"
          style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}
        />
      )}
      <View
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          maxHeight: '85%',
          backgroundColor: colors.plum,
          borderTopLeftRadius: 20,
          borderTopRightRadius: 20,
        }}
      >
        {/* A tall touch area round the small handle, so it is easy to grab. */}
        <View {...drag.panHandlers} style={{ alignItems: 'center', paddingVertical: 10 }}>
          <View style={{ width: 40, height: 4, borderRadius: 2, backgroundColor: colors.mauve }} />
        </View>
        <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 4, gap: 12 }} keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
      </View>
    </>
  );
}
