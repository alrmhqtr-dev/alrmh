import { LOGO_PATHS, LOGO_VIEWBOX } from './lib/logo-paths';

// ALRMH logo (ALRMH_FINAL_V3). Uses currentColor: rose-gold in the maroon sidebar, maroon on the login card.
export function Logo({ width = 180, className, title = 'الرمح ALRMH' }: { width?: number; className?: string; title?: string }) {
  return (
    <svg className={className} width={width} height={(width * 480) / 1880} viewBox={LOGO_VIEWBOX} role="img" aria-label={title} fill="currentColor">
      {LOGO_PATHS.map((d, i) => (
        <path key={i} d={d} />
      ))}
    </svg>
  );
}
