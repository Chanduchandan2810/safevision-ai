'use client';

// ============================================================
// SafeVision AI — Police Sidebar
// ============================================================

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import {
  LayoutDashboard, UserSearch, UserPlus, Bell, Camera, Route,
  BellRing, ClipboardList, UserX, MonitorPlay, FileText, Settings, LogOut, ChevronLeft, ChevronRight, Shield
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface PoliceSidebarProps {
  collapsed: boolean;
  onToggle: () => void;
}

const menuSections = [
  {
    label: 'Main',
    items: [
      { icon: LayoutDashboard, label: 'Dashboard', href: '/police/dashboard' },
      { icon: UserSearch, label: 'Missing Persons', href: '/police/missing-persons' },
      { icon: UserPlus, label: 'Add Missing Person', href: '/police/missing-persons/add' },
    ],
  },
  {
    label: 'Monitoring',
    items: [
      { icon: Bell, label: 'Alerts', href: '/police/alerts' },
      { icon: Camera, label: 'Camera Monitoring', href: '/police/cameras' },
    ],
  },
  {
    label: 'Reports',
    items: [
      { icon: ClipboardList, label: 'Public Reports', href: '/police/public-reports' },
    ],
  },
  {
    label: 'System',
    items: [
      { icon: BellRing, label: 'Notifications', href: '/police/notifications' },
    ],
  },
];

export default function PoliceSidebar({ collapsed, onToggle }: PoliceSidebarProps) {
  const pathname = usePathname();
  const { user, signOut } = useAuth();

  return (
    <aside
      className={cn(
        'fixed left-0 top-0 bottom-0 z-40 flex flex-col',
        'bg-[#0c1222]/95 backdrop-blur-xl',
        'border-r border-slate-700/30',
        'transition-all duration-300 ease-in-out',
        collapsed ? 'w-[72px]' : 'w-[260px]'
      )}
    >
      {/* Logo */}
      <div className={cn('flex items-center gap-3 px-4 h-16 border-b border-slate-700/30', collapsed ? 'justify-center' : '')}>
        <div className="flex items-center justify-center w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500/20 to-cyan-500/20 border border-blue-500/20 shrink-0">
          <Shield className="w-5 h-5 text-blue-400" />
        </div>
        {!collapsed && (
          <div className="animate-fade-in flex flex-col justify-center max-w-[170px]">
            <h1 className="text-base font-bold text-white tracking-tight leading-tight">SafeVision</h1>
            <p className="text-xs text-cyan-400 font-medium tracking-wide truncate mt-0.5" title={user?.policeStationName || 'POLICE PORTAL'}>
              {user?.policeStationName ? user.policeStationName.toUpperCase() : 'POLICE PORTAL'}
            </p>
          </div>
        )}
      </div>

      {/* Menu Items */}
      <nav className="flex-1 py-3 px-3 overflow-y-auto">
        {menuSections.map((section, si) => (
          <div key={section.label}>
            {si > 0 && <div className="my-2 border-t border-slate-700/20" />}
            {!collapsed && (
              <p className="px-3 pt-2 pb-1.5 text-[10px] font-semibold uppercase tracking-widest text-slate-600">{section.label}</p>
            )}
            <div className="space-y-0.5">
              {section.items.map((item) => {
                const isActive = pathname === item.href || (item.href !== '/police/dashboard' && pathname.startsWith(item.href) && item.href !== '/police/missing-persons' || pathname === item.href);
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    title={collapsed ? item.label : undefined}
                    className={cn(
                      'flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium',
                      'transition-all duration-200',
                      isActive
                        ? 'bg-blue-500/10 text-blue-400 border border-blue-500/20 shadow-[inset_0_0_12px_rgba(59,130,246,0.1)]'
                        : 'text-slate-400 hover:text-white hover:bg-white/5 border border-transparent',
                      collapsed ? 'justify-center px-2' : ''
                    )}
                  >
                    <Icon className={cn('w-[18px] h-[18px] shrink-0', isActive && 'drop-shadow-[0_0_6px_rgba(59,130,246,0.5)]')} />
                    {!collapsed && <span className="truncate">{item.label}</span>}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Bottom */}
      <div className="p-3 border-t border-slate-700/30 space-y-1">
        <button
          onClick={signOut}
          title={collapsed ? 'Logout' : undefined}
          className={cn(
            'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium w-full',
            'text-slate-400 hover:text-red-400 hover:bg-red-500/5',
            'transition-all duration-200',
            collapsed ? 'justify-center px-2' : ''
          )}
        >
          <LogOut className="w-5 h-5 shrink-0" />
          {!collapsed && <span>Logout</span>}
        </button>
      </div>

      {/* Toggle */}
      <button
        onClick={onToggle}
        className={cn(
          'absolute -right-3 top-20 w-6 h-6 rounded-full',
          'bg-slate-800 border border-slate-700/50',
          'flex items-center justify-center',
          'text-slate-400 hover:text-blue-400 hover:border-blue-500/30',
          'transition-all duration-200 shadow-lg'
        )}
      >
        {collapsed ? <ChevronRight className="w-3 h-3" /> : <ChevronLeft className="w-3 h-3" />}
      </button>
    </aside>
  );
}
