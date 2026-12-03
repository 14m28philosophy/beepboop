import React, { useCallback, useEffect, useRef, useState } from 'react';

interface ScreenshotPrivacyShieldProps {
  enabled: boolean;
  children: React.ReactNode;
}

export const ScreenshotPrivacyShield: React.FC<ScreenshotPrivacyShieldProps> = ({
  enabled,
  children,
}) => {
  const [isSilentlyHidden, setIsSilentlyHidden] = useState(false);
  const restoreTimerRef = useRef<number | null>(null);

  const clearRestoreTimer = useCallback(() => {
    if (restoreTimerRef.current !== null) {
      window.clearTimeout(restoreTimerRef.current);
      restoreTimerRef.current = null;
    }
  }, []);

  const triggerSilentBlank = useCallback(() => {
    clearRestoreTimer();
    setIsSilentlyHidden(true);
    restoreTimerRef.current = window.setTimeout(() => {
      setIsSilentlyHidden(false);
      restoreTimerRef.current = null;
    }, 2000);
  }, [clearRestoreTimer]);

  useEffect(() => {
    if (!enabled) {
      clearRestoreTimer();
      setIsSilentlyHidden(false);
      return;
    }

    const isScreenshotOrVolumeKey = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      const code = e.code;
      const isPrintShortcut = (e.ctrlKey || e.metaKey) && key === 'p';
      const isBrowserScreenshotShortcut =
        (e.ctrlKey || e.metaKey) && e.shiftKey && key === 's';
      const isMacScreenshotShortcut =
        e.metaKey && e.shiftKey && (key === '3' || key === '4' || key === '5');
      const isPrintScreen = e.key === 'PrintScreen' || code === 'PrintScreen';
      const isVolumeKey =
        e.key === 'AudioVolumeDown' ||
        e.key === 'VolumeDown' ||
        e.key === 'AudioVolumeUp' ||
        e.key === 'VolumeUp' ||
        code === 'AudioVolumeDown' ||
        code === 'VolumeDown' ||
        code === 'AudioVolumeUp' ||
        code === 'VolumeUp';

      return {
        matched:
          isPrintScreen ||
          isPrintShortcut ||
          isBrowserScreenshotShortcut ||
          isMacScreenshotShortcut ||
          isVolumeKey,
        isPrintScreen,
      };
    };

    const handleKeyGuard = (e: KeyboardEvent) => {
      const { matched, isPrintScreen } = isScreenshotOrVolumeKey(e);
      if (!matched) return;

      e.preventDefault();
      e.stopPropagation();
      triggerSilentBlank();

      if (isPrintScreen && navigator.clipboard?.writeText) {
        void navigator.clipboard.writeText('').catch(() => {
          // Ignore clipboard permission errors
        });
      }
    };

    const handleContextMenu = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'TEXTAREA' || target.tagName === 'INPUT')) {
        return;
      }
      e.preventDefault();
    };

    const handleDragStart = (e: DragEvent) => {
      e.preventDefault();
    };

    window.addEventListener('keydown', handleKeyGuard, { capture: true });
    window.addEventListener('keyup', handleKeyGuard, { capture: true });
    window.addEventListener('contextmenu', handleContextMenu);
    window.addEventListener('dragstart', handleDragStart);

    return () => {
      window.removeEventListener('keydown', handleKeyGuard, { capture: true });
      window.removeEventListener('keyup', handleKeyGuard, { capture: true });
      window.removeEventListener('contextmenu', handleContextMenu);
      window.removeEventListener('dragstart', handleDragStart);
      clearRestoreTimer();
    };
  }, [clearRestoreTimer, enabled, triggerSilentBlank]);

  return (
    <div
      className={`relative w-full h-full ${
        enabled ? 'select-none [&_input]:select-text [&_textarea]:select-text' : ''
      }`}
    >
      <div
        aria-hidden={isSilentlyHidden}
        className={`w-full h-full ${
          isSilentlyHidden ? 'opacity-0 blur-3xl pointer-events-none' : ''
        }`}
      >
        {children}
      </div>
    </div>
  );
};
