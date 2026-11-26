import { Dropdown } from 'antd';
import { Bell } from 'lucide-react';

export default function Notification() {
  const notificationItems = {
    items: [
      {
        key: 'empty',
        label: (
          <div className="p-2 min-w-55">
            <div className="font-semibold text-xs text-ink">No Notifications</div>
            <div className="text-[11px] text-ink-muted mt-1">You Are Up To Date.</div>
          </div>
        ),
        disabled: true,
      },
    ],
  };

  return (
    <Dropdown menu={notificationItems} placement="bottomRight" trigger={['click']}>
      <button
        type="button"
        className="flex items-center justify-center w-9 h-9 rounded-full border border-white/50 text-white hover:bg-white/10 transition-colors cursor-pointer"
      >
        <Bell className="w-4.5 h-4.5" />
      </button>
    </Dropdown>
  );
}
