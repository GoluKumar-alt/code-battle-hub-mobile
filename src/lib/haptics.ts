import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

const isNative = Platform.OS === 'ios' || Platform.OS === 'android';

export function triggerSelectionHaptic(): void {
  if (!isNative) return;
  void Haptics.selectionAsync().catch(() => {
    // Ignore on devices without haptic hardware.
  });
}

export function triggerLightImpact(): void {
  if (!isNative) return;
  void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {
    // Ignore on devices without haptic hardware.
  });
}

export function triggerSuccessHaptic(): void {
  if (!isNative) return;
  void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {
    // Ignore on devices without haptic hardware.
  });
}

export function triggerWarningHaptic(): void {
  if (!isNative) return;
  void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {
    // Ignore on devices without haptic hardware.
  });
}

export function triggerErrorHaptic(): void {
  if (!isNative) return;
  void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {
    // Ignore on devices without haptic hardware.
  });
}
