import React from 'react';

interface ConfirmModalProps {
  open: boolean;
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmModal: React.FC<ConfirmModalProps> = ({
  open,
  title,
  description,
  confirmLabel = 'Delete',
  cancelLabel = 'Cancel',
  danger = true,
  onConfirm,
  onCancel,
}) => {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
      onClick={onCancel}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 px-5 backdrop-blur-[2px]"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="card w-full max-w-[360px] p-5 shadow-2xl"
      >
        <h2
          id="confirm-modal-title"
          className="font-display text-[22px] leading-snug text-[var(--text)]"
        >
          {title}
        </h2>
        {description && (
          <p className="mt-1.5 text-[14px] leading-relaxed text-[var(--text-muted)]">
            {description}
          </p>
        )}
        <div className="mt-5 grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="btn-outline min-h-[44px] text-[14px]"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="min-h-[44px] rounded-[14px] text-[14px] font-semibold transition hover:opacity-90"
            style={
              danger
                ? { backgroundColor: 'var(--danger)', color: '#fff' }
                : { backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }
            }
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
