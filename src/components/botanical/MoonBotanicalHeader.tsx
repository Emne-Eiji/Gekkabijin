import { AsanohaPattern } from './AsanohaPattern';
import { CereusMark } from './CereusMark';

/** Decorative hero composition: moonlit cereus + textile texture. Moon is metaphor only. */
export function MoonBotanicalHeader() {
  return (
    <div className="moon-header" aria-hidden="true">
      <AsanohaPattern id="hero-asanoha" opacity={0.06} />
      <div className="moon-header__moon" />
      <CereusMark size={92} className="moon-header__flower" aria-hidden="true" />
      <svg className="moon-header__branch" viewBox="0 0 220 80" aria-hidden="true">
        <g fill="none" stroke="var(--color-sage)" strokeWidth="1.3" strokeLinecap="round" opacity="0.7">
          <path d="M10 66 C 60 40, 120 52, 210 24" />
          <path d="M70 52c6-10 16-12 24-8-4 9-14 12-24 8Z" fill="var(--color-sage-soft)" />
          <path d="M130 44c5-9 14-11 21-7-3 8-12 11-21 7Z" fill="var(--color-sage-soft)" />
          <circle cx="176" cy="30" r="5" fill="var(--color-sakura)" stroke="none" />
          <circle cx="190" cy="26" r="3.5" fill="var(--color-sakura-soft)" stroke="none" />
        </g>
      </svg>
    </div>
  );
}
