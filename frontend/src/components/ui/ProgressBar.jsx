export function ProgressBar({ value = 0, className = '' }) {
  const clamped = Math.min(100, Math.max(0, Number(value) || 0));

  return (
    <div className={`flex items-center gap-2 ${className}`}>
      <div className="h-2 flex-1 overflow-hidden rounded-full bg-line">
        <div
          className="h-full rounded-full bg-brand-green transition-all"
          style={{ width: `${clamped}%` }}
        />
      </div>
      <span className="shrink-0 text-xs font-semibold text-ink-muted">{clamped}%</span>
    </div>
  );
}

export default ProgressBar;
