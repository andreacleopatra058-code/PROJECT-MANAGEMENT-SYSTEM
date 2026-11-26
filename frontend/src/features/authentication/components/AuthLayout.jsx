import React from 'react';
import HeaderBar from '../../../components/layout/HeaderBar';

const AUTH_BACKGROUND =
  'https://images.unsplash.com/photo-1514565131-fce0801e5785?auto=format&fit=crop&w=1920&q=80';

export function AuthLayout({ children }) {
  return (
    <div className="min-h-screen relative">
      <HeaderBar showUserProfile={false} />

      <div
        className="fixed inset-0 top-[90px] -z-10 bg-cover bg-center bg-no-repeat"
        style={{ backgroundImage: `url(${AUTH_BACKGROUND})` }}
        aria-hidden
      />
      <div
        className="fixed inset-0 top-[90px] -z-10 bg-white/30 backdrop-blur-sm"
        aria-hidden
      />

      <main className="pt-[90px] min-h-screen flex items-center justify-center px-4 py-10">
        {children}
      </main>
    </div>
  );
}

export default AuthLayout;
