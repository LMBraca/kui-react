'use client';
import { useEffect, type RefObject } from 'react';
import { isRtlElement } from '@/modules/ui/_shared/dom';

type UseLightboxKeyboardArgs = {
  open: boolean;
  onClose: () => void;
  onPrev: () => void;
  onNext: () => void;
  /** The lightbox element, read for its direction: right to left, ← is next and → is previous. */
  root?: RefObject<HTMLElement | null>;
};

/**
 * Wires the lightbox keyboard map (←, →, Escape) and toggles
 * `document.body.style.overflow` to lock the page scroll while open.
 * ← and → follow the reading direction of `root` (swapped right to left).
 */
export function useLightboxKeyboard({ open, onClose, onPrev, onNext, root }: UseLightboxKeyboardArgs) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      const rtl = isRtlElement(root?.current);
      if ((e.key === 'ArrowLeft') !== rtl) onPrev();
      else onNext();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose, onPrev, onNext, root]);

  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [open]);
}
