import { useEffect, type ReactNode } from 'react';
import { X } from 'lucide-react';

interface SheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
}

export function Sheet({ open, onClose, title, subtitle, children, footer }: SheetProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#132018]/45 backdrop-blur-sm p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="w-full sm:max-w-lg max-h-[90dvh] flex flex-col bg-white rounded-t-3xl sm:rounded-2xl border border-[#E4E8E4] shadow-xl overflow-hidden"
      >
        <div className="pt-2.5 pb-1 sm:hidden flex justify-center shrink-0">
          <div className="w-10 h-1.5 rounded-full bg-[#D2D9D3]" aria-hidden="true" />
        </div>
        <div className="flex items-start justify-between gap-4 px-5 py-3.5 border-b border-[#ECEFEA] shrink-0">
          <div className="min-w-0">
            <h2 className="font-display text-lg font-bold text-[#132018] leading-snug truncate">
              {title}
            </h2>
            {subtitle && (
              <p className="text-xs text-[#5A655E] mt-0.5 truncate">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={`Tutup ${title}`}
            className="min-h-[44px] min-w-[44px] -mr-2 -my-1.5 rounded-xl flex items-center justify-center text-[#5A655E] hover:bg-[#F2F5F2] hover:text-[#132018] transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="px-5 py-4 overflow-y-auto flex-1">{children}</div>
        {footer && (
          <div className="px-5 py-3.5 pb-safe border-t border-[#ECEFEA] bg-[#FAFBFA] shrink-0">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
