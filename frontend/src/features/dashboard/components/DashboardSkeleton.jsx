import { Skeleton } from 'antd';

const DEFAULT_GRID = 'grid-cols-1 md:grid-cols-2 xl:grid-cols-4';

export function DashboardSkeleton({
  count = 4,
  compact = false,
  className = '',
  gridClassName = DEFAULT_GRID,
}) {
  const padding = compact ? 'p-4' : 'p-5';
  const valueHeight = compact ? 28 : 36;
  const valueWidth = compact ? 40 : 56;

  return (
    <div className={`grid ${gridClassName} gap-4 ${className}`.trim()}>
      {Array.from({ length: count }, (_, index) => (
        <div
          key={`dashboard-skeleton-${index}`}
          className={`bg-surface border border-line rounded-xl w-full text-left ${padding}`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex-1 min-w-0 space-y-2">
              <Skeleton.Input
                active
                size="small"
                style={{ width: '70%', maxWidth: 168, minWidth: 96, height: 12 }}
              />
              <Skeleton.Input
                active
                size="small"
                style={{
                  width: valueWidth,
                  minWidth: valueWidth,
                  height: valueHeight,
                }}
              />
            </div>
            <Skeleton.Avatar active size={40} className="flex-shrink-0" />
          </div>
        </div>
      ))}
    </div>
  );
}

export default DashboardSkeleton;
