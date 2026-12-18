'use client';

import React, { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { usePathname, useRouter } from 'next/navigation';
import { Sidebar } from '@/widgets/navigation/Sidebar';
import { BottomNav } from '@/widgets/navigation/BottomNav';
import { useUserStore, isTokenExpired } from '@/entities/user/useUserStore';
import { APP_NAVIGATION_ITEMS } from '@/shared/config/navigation.config';
import { AuthPageView } from '@/views/auth/AuthPageView';
import { PwaRegister } from '@/shared/ui/PwaRegister';
import { DevToolsGuard } from '@/shared/ui/DevToolsGuard';

const AddTransactionModal = dynamic(
  () => import('@/features/add-transaction/AddTransactionModal').then((m) => m.AddTransactionModal),
  { ssr: false },
);

const AddEditOrderModal = dynamic(
  () => import('@/features/order-management').then((m) => m.AddEditOrderModal),
  { ssr: false },
);

export function ClientLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { user, token, role, initAuth, logout } = useUserStore();
  const [mounted, setMounted] = useState(false);
  const [isQuickAddOpen, setIsQuickAddOpen] = useState(false);
  const [isAddOrderOpen, setIsAddOrderOpen] = useState(false);
  const [contentKey, setContentKey] = useState(0);

  const userRole = role || user?.role || 'PERSONAL';

  useEffect(() => {
    initAuth();
    setMounted(true);
  }, [initAuth]);

  // Lắng nghe sự kiện hết hạn token (401) để tự động đăng xuất và bắt buộc login lại
  useEffect(() => {
    const handleUnauthorized = () => {
      logout();
      router.replace('/');
    };
    window.addEventListener('auth:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('auth:unauthorized', handleUnauthorized);
  }, [logout, router]);

  // Route Guard: Tự động chuyển về /dashboard nếu truy cập trang không thuộc Role hiện tại
  useEffect(() => {
    if (!mounted || !token || !user || isTokenExpired(token)) return;

    const currentItem = APP_NAVIGATION_ITEMS.find((item) => {
      const itemBase = item.href.split('?')[0];
      if (itemBase === '/dashboard') return pathname === '/dashboard';
      return pathname.startsWith(itemBase);
    });

    if (currentItem && currentItem.allowedRoles) {
      if (!currentItem.allowedRoles.includes(userRole)) {
        // Trang không thuộc role hiện tại -> Tự động chuyển về Dashboard
        router.replace('/dashboard');
      }
    }
  }, [pathname, userRole, mounted, token, user, router]);

  if (!mounted) {
    return (
      <div className="min-h-screen w-full flex items-center justify-center bg-slate-900 text-slate-400">
        <div className="w-8 h-8 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  // Nếu chưa đăng nhập hoặc token đã hết hạn -> Bắt buộc hiển thị trang Login
  if (!token || !user || isTokenExpired(token)) {
    return (
      <>
        <DevToolsGuard />
        <AuthPageView onSuccess={() => {}} />
      </>
    );
  }

  const handleOpenBottomAdd = () => {
    if (userRole === 'SALES') {
      setIsAddOrderOpen(true);
    } else {
      setIsQuickAddOpen(true);
    }
  };

  return (
    <>
      <div className="fixed top-0 left-0 right-0 h-[env(safe-area-inset-top,0px)] bg-white dark:bg-slate-900 z-50 pointer-events-none" />

      <DevToolsGuard />
      <PwaRegister />
      <Sidebar />

      <div key={contentKey} className="flex-1 flex flex-col min-w-0">
        {children}
      </div>

      <BottomNav onOpenQuickAdd={handleOpenBottomAdd} />

      {/* Modal Thêm Giao Dịch (Chế độ Cá Nhân) - chỉ tải và mount khi mở */}
      {isQuickAddOpen && (
        <AddTransactionModal
          isOpen={isQuickAddOpen}
          onClose={() => setIsQuickAddOpen(false)}
          onSuccess={() => {
            const event = new CustomEvent('app:data-updated', {
              detail: { type: 'transaction' },
              cancelable: true,
            });
            const handled = !window.dispatchEvent(event);
            if (!handled) setContentKey((k) => k + 1);
          }}
        />
      )}

      {/* Modal Thêm Đơn Hàng Mới (Chế độ Bán Hàng) - chỉ tải và mount khi mở */}
      {isAddOrderOpen && (
        <AddEditOrderModal
          isOpen={isAddOrderOpen}
          onClose={() => setIsAddOrderOpen(false)}
          onSuccess={() => {
            const event = new CustomEvent('app:data-updated', {
              detail: { type: 'order' },
              cancelable: true,
            });
            const handled = !window.dispatchEvent(event);
            if (!handled) setContentKey((k) => k + 1);
          }}
        />
      )}
    </>
  );
}
