export function StatCard({ label, value, onClick, disabled = false, compact = false, icon: Icon }) {
  const spacing = compact ? 'p-4' : 'p-5';
  const className = disabled
    ? `bg-surface border border-line ${spacing} rounded-xl text-left w-full cursor-default`
    : `bg-surface border border-line ${spacing} rounded-xl text-left transition-shadow hover:shadow-md w-full`;

  if (disabled) {
    return (
      <div className={className}>
        <div className="flex items-start justify-between">
          <div className="flex-1">
            <span className="text-xs font-bold text-ink-muted tracking-wider">{label}</span>
            <h2 className={`${compact ? 'text-2xl' : 'text-3xl'} font-extrabold text-ink mt-1`}>{value}</h2>
          </div>
          {Icon && (
            <div className="flex items-center justify-center w-10 h-10 rounded-full bg-accent/10 flex-shrink-0 ml-3">
              <Icon className="w-5 h-5 text-accent" />
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <button type="button" onClick={onClick} className={className}>
      <div className="flex items-start justify-between">
        <div className="flex-1">
          <span className="text-xs font-bold text-ink-muted tracking-wider">{label}</span>
          <h2 className={`${compact ? 'text-2xl' : 'text-3xl'} font-extrabold text-ink mt-1`}>{value}</h2>
        </div>
        {Icon && (
          <div className="flex items-center justify-center w-10 h-10 rounded-full bg-accent/10 flex-shrink-0 ml-3">
            <Icon className="w-5 h-5 text-accent" />
          </div>
        )}
      </div>
    </button>
  );
}

export default StatCard;
