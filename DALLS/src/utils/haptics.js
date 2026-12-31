import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';

export const isHapticsEnabled = () => {
  try {
    return localStorage.getItem('dalls_haptics_enabled') !== 'false';
  } catch {
    return true;
  }
};

export const setHapticsEnabled = (enabled) => {
  try {
    localStorage.setItem('dalls_haptics_enabled', enabled ? 'true' : 'false');
  } catch {
    // ignore storage errors
  }
};

const isNative = () => {
  try {
    return isHapticsEnabled() && Capacitor.isNativePlatform();
  } catch {
    return false;
  }
};

export async function hapticLight() {
  if (!isNative()) return;
  try {
    await Haptics.impact({ style: ImpactStyle.Light });
  } catch {
    // ignore unsupported device errors
  }
}

export async function hapticMedium() {
  if (!isNative()) return;
  try {
    await Haptics.impact({ style: ImpactStyle.Medium });
  } catch {
    // ignore unsupported device errors
  }
}

export async function hapticSuccess() {
  if (!isNative()) return;
  try {
    await Haptics.notification({ type: NotificationType.Success });
  } catch {
    // ignore unsupported device errors
  }
}

export async function hapticWarning() {
  if (!isNative()) return;
  try {
    await Haptics.notification({ type: NotificationType.Warning });
  } catch {
    // ignore unsupported device errors
  }
}
