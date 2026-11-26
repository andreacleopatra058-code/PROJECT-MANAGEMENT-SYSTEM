import { Dropdown, Avatar, Spin } from 'antd';
import { LogOut, Headphones } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../features/authentication/hooks/useAuth';
import { getInitials } from '../../lib/userUtils';
import Notification from './Notification';
import ThemeToggle from './ThemeToggle';
import FullscreenToggle from './FullscreenToggle';
import logoNssf from '../../assets/images/logo_nssf.png';
import { notifyError, notifySuccess } from '../../lib/alerts';

const HEADER_HEIGHT = 96;

export function HeaderBar({ showUserProfile = true }) {
  const navigate = useNavigate();
  const { user, logout } = useAuth();

  const displayName = user?.name ?? '';
  const initials = getInitials(displayName);

  const handleLogout = async () => {
    try {
      await logout();
      notifySuccess('Logged Out Successfully.');
      navigate('/login');
    } catch (error) {
      const errorMessage =
        typeof error === 'string' ? error : error?.message || 'Unable to log out.';
      notifyError(errorMessage);
    }
  };

  const handleMenuClick = (e) => {
    if (e.key === 'logout') {
      handleLogout();
    }
  };

  const menuItems = [
    {
      key: 'profile',
      label: (
        <div className="px-2 py-1">
          <p className="font-semibold text-ink dark:text-white m-0">{displayName}</p>
          <p className="text-xs text-ink-muted dark:text-gray-400 m-0">{user?.email}</p>
        </div>
      ),
      disabled: true,
    },
    { type: 'divider' },
    {
      key: 'logout',
      className: 'logout-menu-item',
      icon: <LogOut className="w-4 h-4" />,
      label: 'Logout',
    },
  ];

  return (
    <header
      className="fixed top-0 left-0 right-0 z-50 w-full flex select-none shadow-md"
      style={{ height: HEADER_HEIGHT }}
    >
      <img
        src={logoNssf}
        alt="NSSF Crest"
        className="absolute left-6 top-0 h-full w-auto object-contain z-20"
      />

      <div className="flex-1 flex flex-col min-w-0">
        <div className="h-[54px] bg-maroon dark:bg-maroon-dark flex items-center justify-between pl-29 pr-6 shrink-0 border-b-2 border-gold">
          <span className="min-w-0 truncate text-lg font-bold tracking-wide text-white uppercase">
            ICT MANAGEMENT SYSTEM (ICTMS)
          </span>
          <div className="flex items-center gap-3 shrink-0">
            <ThemeToggle />
            <FullscreenToggle />
            <Notification />

            {showUserProfile && user && (
              <Dropdown
                menu={{ items: menuItems, onClick: handleMenuClick }}
                placement="bottomRight"
                trigger={['click']}
              >
                <div className="flex items-center gap-3 py-1 pl-1 pr-4 border rounded-full border-white/50 cursor-pointer group hover:bg-white/5 transition-colors">
                  <Avatar
                    size={36}
                    style={{ backgroundColor: 'var(--color-gold)', color: 'var(--color-maroon)' }}
                    className="font-bold! text-sm! shrink-0 border-none"
                  >
                    {initials}
                  </Avatar>
                  <span className="hidden sm:inline text-white font-bold text-sm whitespace-nowrap group-hover:text-gold transition-colors duration-150">
                    {displayName}
                  </span>
                </div>
              </Dropdown>
            )}

            {showUserProfile && !user && (
              <Spin size="small" className="ml-2" />
            )}
          </div>
        </div>

        <div className="h-[42px] bg-gold flex items-center justify-between pl-32 pr-6 shrink-0">
          <span className="whitespace-nowrap text-sm font-bold tracking-wide text-black">Project Management
          </span>
          <div className="flex items-center gap-2 shrink-0">
            <Headphones className="w-5 h-5 text-black" />
            <span className="text-black text-xs font-semibold">Support Desk</span>
          </div>
        </div>

      </div>
    </header>
  );
}

export default HeaderBar;
