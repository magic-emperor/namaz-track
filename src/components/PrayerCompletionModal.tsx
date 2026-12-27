import React, { useEffect, useState } from 'react';
import { Bookmark, Check, RefreshCw } from 'lucide-react';
import type { CuratedVerse } from '../lib/deenContent';
import styles from './PrayerCompletionModal.module.css';

interface PrayerCompletionModalProps {
  open: boolean;
  verse: CuratedVerse;
  onShuffle: () => void;
  onSaveVerse: (verse: CuratedVerse) => Promise<void>;
  onClose: () => void;
}

export const PrayerCompletionModal: React.FC<PrayerCompletionModalProps> = ({
  open,
  verse,
  onShuffle,
  onSaveVerse,
  onClose,
}) => {
  const [closing, setClosing] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setSaved(false);
  }, [verse.key]);

  useEffect(() => {
    if (open) setClosing(false);
  }, [open]);

  if (!open) return null;

  const handleClose = () => {
    setClosing(true);
    window.setTimeout(() => {
      onClose();
      setClosing(false);
    }, 520);
  };

  const handleSave = async () => {
    await onSaveVerse(verse);
    setSaved(true);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="five-done-title"
      className={`${styles.overlay} ${closing ? styles.overlayClosing : ''}`}
      onClick={handleClose}
    >
      <div
        className={`${styles.card} ${closing ? styles.cardClosing : ''}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className={styles.sparkles} aria-hidden="true">
          <span className={styles.spark} />
          <span className={styles.spark} />
          <span className={styles.spark} />
          <span className={styles.spark} />
          <span className={styles.spark} />
          <span className={styles.spark} />
          <span className={styles.spark} />
          <span className={styles.spark} />
        </div>

        <div className={styles.emblemWrap} aria-hidden="true">
          <span className={styles.halo} />
          <span className={styles.ring} />
          <span className={styles.emblemCore}>🌙</span>
        </div>

        <span className={styles.badge}>5 of 5 Completed · Alhamdulillah</span>

        <h2 id="five-done-title" className={styles.title}>
          May Allah accept all your prayers today
        </h2>
        <p className={styles.subtitle}>
          Your random quote for today for completing all 5 mandatory prayers
        </p>

        <div className={styles.verseBox}>
          <p className={styles.arabic}>{verse.arabic}</p>
          <p className={styles.translation}>“{verse.translation}”</p>
          <p className={styles.reference}>{verse.reference}</p>
        </div>

        <div className={styles.actions}>
          <div className={styles.secondaryRow}>
            <button type="button" onClick={() => void handleSave()} className={styles.secondaryBtn}>
              {saved ? <Check className="h-3.5 w-3.5" /> : <Bookmark className="h-3.5 w-3.5" />}
              {saved ? 'Saved' : 'Save verse'}
            </button>
            <button type="button" onClick={onShuffle} className={styles.secondaryBtn}>
              <RefreshCw className="h-3.5 w-3.5" />
              Another verse
            </button>
          </div>
          <button type="button" onClick={handleClose} className={styles.primaryBtn}>
            Ameen · Close
          </button>
        </div>
      </div>
    </div>
  );
};
