import { Dropdown } from 'antd';
import { MoreVertical } from 'lucide-react';

export function ActivityActionMenu({ items, ariaLabel = 'Activity actions' }) {
  return (
    <div className="flex justify-center">
      <Dropdown menu={{ items }} trigger={['click']}>
        <button
          type="button"
          className="flex h-8 w-8 items-center justify-center rounded-md text-ink-muted hover:bg-paper hover:text-ink"
          aria-label={ariaLabel}
        >
          <MoreVertical className="h-4 w-4" />
        </button>
      </Dropdown>
    </div>
  );
}

export default ActivityActionMenu;
