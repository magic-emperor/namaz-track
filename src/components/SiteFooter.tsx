import { useEffect, useRef, useState } from 'react';
import styles from './SiteFooter.module.css';

const LETTERS = ['J', 'O', 'U', 'R', 'N', 'E', 'Y'] as const;

export function SiteFooter() {
  const year = new Date().getFullYear();
  const wordmarkRef = useRef<HTMLDivElement>(null);
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    const el = wordmarkRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setRevealed(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setRevealed(true);
          io.disconnect();
        }
      },
      { threshold: 0.1 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <footer className={styles.footer}>
      {/* Top editorial section */}
      <div className={styles.top}>
        <div className={styles.brandCol}>
          <span className={styles.logoText}>J O U R N E Y</span>
          <p className={styles.brandTagline}>A calmer rhythm. A closer heart.</p>
          <p className={styles.brandSub}>
            Thoughtfully crafted for daily Salah, Quran &amp; quiet reflection.
          </p>

          {/* Compact kinetic perimeter-beam pills (Portfolio · LinkedIn · Aien) */}
          <div className={styles.makerPills}>
            <a
              href="https://faizzanportfolio.netlify.app/"
              target="_blank"
              rel="noopener noreferrer"
              className={styles.makerPill}
              aria-label="Faizan Khan Portfolio"
            >
              <span className={styles.pillBeam} aria-hidden="true" />
              <span className={styles.pillIconWrap} aria-hidden="true">
                <svg className={styles.pillSvg} viewBox="0 0 20 20" fill="none">
                  <circle
                    className={styles.pillOrbit}
                    cx="10"
                    cy="10"
                    r="8.5"
                    stroke="#d9b45f"
                    strokeOpacity="0.65"
                    strokeWidth="1.2"
                    strokeDasharray="12 16"
                    strokeLinecap="round"
                  />
                  <path
                    d="M7.5 6.2H11L12.8 8V13.4C12.8 13.7 12.6 13.9 12.3 13.9H7.5C7.2 13.9 7 13.7 7 13.4V6.7C7 6.4 7.2 6.2 7.5 6.2Z"
                    stroke="#eee9db"
                    strokeWidth="1.1"
                    strokeLinejoin="round"
                  />
                </svg>
              </span>
              <span className={styles.pillRoll}>
                <span className={styles.pillText}>Portfolio</span>
                <span className={styles.pillTextAlt} aria-hidden="true">
                  Portfolio ↗
                </span>
              </span>
            </a>

            <a
              href="https://www.linkedin.com/in/faizan-khan-personal-lkn/"
              target="_blank"
              rel="noopener noreferrer"
              className={styles.makerPill}
              aria-label="Faizan Khan LinkedIn"
            >
              <span className={styles.pillBeam} aria-hidden="true" />
              <span className={styles.pillIconWrap} aria-hidden="true">
                <svg className={styles.pillSvg} viewBox="0 0 20 20" fill="none">
                  <circle
                    className={styles.pillOrbitReverse}
                    cx="10"
                    cy="10"
                    r="8.5"
                    stroke="#eee9db"
                    strokeOpacity="0.55"
                    strokeWidth="1.2"
                    strokeDasharray="12 16"
                    strokeLinecap="round"
                  />
                  <path
                    className={styles.liStroke}
                    d="M7.6 9.3V13M7.6 7.3V7.4M9.8 13V9.3M9.8 10.7C9.8 9.7 10.6 9.1 11.4 9.1C12.3 9.1 12.8 9.8 12.8 10.8V13"
                    stroke="#d9b45f"
                    strokeWidth="1.45"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </span>
              <span className={styles.pillRoll}>
                <span className={styles.pillText}>LinkedIn</span>
                <span className={styles.pillTextAlt} aria-hidden="true">
                  LinkedIn ↗
                </span>
              </span>
            </a>

            <a
              href="https://www.linkedin.com/in/syeda-mehnaz-8a1252392?utm_source=share_via&utm_content=profilec"
              target="_blank"
              rel="noopener noreferrer"
              className={styles.makerPill}
              aria-label="Aien LinkedIn"
            >
              <span className={styles.pillBeam} aria-hidden="true" />
              <span className={styles.pillIconWrap} aria-hidden="true">
                <svg className={styles.pillSvg} viewBox="0 0 20 20" fill="none">
                  <circle
                    className={styles.pillOrbit}
                    cx="10"
                    cy="10"
                    r="8.5"
                    stroke="#d9b45f"
                    strokeOpacity="0.65"
                    strokeWidth="1.2"
                    strokeDasharray="12 16"
                    strokeLinecap="round"
                  />
                  <path
                    className={styles.liStroke}
                    d="M7.6 9.3V13M7.6 7.3V7.4M9.8 13V9.3M9.8 10.7C9.8 9.7 10.6 9.1 11.4 9.1C12.3 9.1 12.8 9.8 12.8 10.8V13"
                    stroke="#eee9db"
                    strokeWidth="1.35"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </span>
              <span className={styles.pillRoll}>
                <span className={styles.pillText}>Aien</span>
                <span className={styles.pillTextAlt} aria-hidden="true">
                  Aien ↗
                </span>
              </span>
            </a>
          </div>
        </div>

        {/* Two compact editorial columns */}
        <div className={styles.infoGrid}>
          <div className={styles.col}>
            <span className={styles.colHeading}>LESS, BUT STEADIER</span>
            <ul className={styles.colList}>
              <li>One prayer at a time</li>
              <li>More presence</li>
              <li>Lasting peace</li>
            </ul>
          </div>
          <div className={styles.col}>
            <span className={styles.colHeading}>PRIVATE BY DESIGN</span>
            <p className={styles.colBody}>
              Your worship. Your space. Kept quiet, safe &amp; serene.
            </p>
          </div>
        </div>
      </div>

      {/* Staggered serif wordmark */}
      <div
        ref={wordmarkRef}
        className={`${styles.wordmarkWrap} ${revealed ? styles.wordmarkIn : ''}`}
        aria-hidden="true"
      >
        <div className={styles.wordmark}>
          {LETTERS.map((ch, idx) => (
            <span
              key={ch}
              className={styles.wordmarkChar}
              style={{ animationDelay: `${idx * 70}ms` }}
            >
              {ch}
            </span>
          ))}
        </div>
      </div>

      {/* Bottom credits strip */}
      <div className={styles.bottom}>
        <div className={styles.duaBlock}>
          <p className={styles.duaNote}>
            If this space brings you peace, please remember us in your duas.{' '}
            <span className={styles.duaArabic} lang="ar">
              جَزَاكَ اللَّهُ خَيْرًا
            </span>
          </p>
          <p className={styles.duaPersonal}>
            Please remember <strong>Faizan</strong> and <strong>Mehnaz</strong> in your duas — we
            are going through difficult times, so kindly pray that Allah grants us ease, patience,
            and relief from every hardship.
          </p>
        </div>

        <div className={styles.creditLine}>
          Designed and Developed by{' '}
          <a
            href="https://faizzanportfolio.netlify.app/"
            target="_blank"
            rel="noopener noreferrer"
            className={styles.creditLink}
          >
            Faizan Khan
          </a>
          <span className={styles.creditSep} aria-hidden="true">
            ·
          </span>
          <a
            href="https://www.linkedin.com/in/faizan-khan-personal-lkn/"
            target="_blank"
            rel="noopener noreferrer"
            className={styles.creditLink}
          >
            LinkedIn
          </a>
        </div>

        <div className={styles.creditLine}>
          Tested with care by{' '}
          <a
            href="https://www.linkedin.com/in/syeda-mehnaz-8a1252392?utm_source=share_via&utm_content=profilec"
            target="_blank"
            rel="noopener noreferrer"
            className={styles.creditLink}
          >
            Aien
          </a>
          <span className={styles.creditSep} aria-hidden="true">
            ·
          </span>
          <a
            href="https://www.linkedin.com/in/syeda-mehnaz-8a1252392?utm_source=share_via&utm_content=profilec"
            target="_blank"
            rel="noopener noreferrer"
            className={styles.creditLink}
          >
            LinkedIn
          </a>
        </div>

        <div className={styles.metaRow}>
          <span className={styles.copyright}>© {year} My Journey to Allah · v1.4.3.0</span>
          <span className={styles.motto}>Consistency over perfection.</span>
        </div>
      </div>
    </footer>
  );
}
