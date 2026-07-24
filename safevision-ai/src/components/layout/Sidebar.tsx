'use client';

// ============================================================
// SafeVision AI — Sidebar Component
// ============================================================

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import {
  LayoutDashboard,
  Camera,
  Bell,
  UserSearch,
  FileText,
  Route,
  Settings,
  LogOut,
  ChevronLeft,
  ChevronRight,
  Shield,
  BarChart3,
  Users,
  BellRing,
  History,
  HeartPulse,
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface SidebarProps {
  collapsed: boolean;
  onToggle: () => void;
}

const menuSections = [
  {
    label: 'Main',
    items: [
      { icon: LayoutDashboard, label: 'Dashboard', href: '/' },
      { icon: Camera, label: 'Live Cameras', href: '/cameras' },
      { icon: Bell, label: 'Alerts', href: '/alerts' },
      { icon: UserSearch, label: 'Missing Persons', href: '/missing-persons' },
      { icon: FileText, label: 'Logs', href: '/logs' },
      { icon: Route, label: 'Tracking', href: '/tracking' },
    ],
  },
  {
    label: 'Management',
    items: [
      { icon: BarChart3, label: 'Reports', href: '/reports' },
      { icon: BellRing, label: 'Notifications', href: '/notifications' },
      { icon: Users, label: 'User Management', href: '/users' },
    ],
  },
  {
    label: 'System',
    items: [
      { icon: History, label: 'Activity History', href: '/activity' },
      { icon: HeartPulse, label: 'System Health', href: '/health' },
      { icon: Settings, label: 'Settings', href: '/settings' },
    ],
  },
];

export default function Sidebar({ collapsed, onToggle }: SidebarProps) {
  const pathname = usePathname();
  const { signOut } = useAuth();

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
      <div className={cn(
        'flex items-center gap-3 px-4 h-16 border-b border-slate-700/30',
        collapsed ? 'justify-center' : ''
      )}>
        <div className="flex items-center justify-center w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-500/20 to-purple-500/20 border border-cyan-500/20 shrink-0">
          <Shield className="w-5 h-5 text-cyan-400" />
        </div>
        {!collapsed && (
          <div className="animate-fade-in">
            <h1 className="text-base font-bold text-white tracking-tight leading-tight">SafeVision</h1>
            <p className="text-[10px] text-cyan-400/70 font-mono tracking-wider">AI SURVEILLANCE</p>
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
                const isActive = pathname === item.href || (item.href !== '/' && pathname.startsWith(item.href));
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
                        ? 'bg-cyan-500/10 text-cyan-400 border border-cyan-500/20 shadow-[inset_0_0_12px_rgba(6,182,212,0.1)]'
                        : 'text-slate-400 hover:text-white hover:bg-white/5 border border-transparent',
                      collapsed ? 'justify-center px-2' : ''
                    )}
                  >
                    <Icon className={cn('w-[18px] h-[18px] shrink-0', isActive && 'drop-shadow-[0_0_6px_rgba(6,182,212,0.5)]')} />
                    {!collapsed && <span className="truncate">{item.label}</span>}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Bottom section */}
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

      {/* Collapse Toggle */}
      <button
        onClick={onToggle}
        className={cn(
          'absolute -right-3 top-20 w-6 h-6 rounded-full',
          'bg-slate-800 border border-slate-700/50',
          'flex items-center justify-center',
          'text-slate-400 hover:text-cyan-400 hover:border-cyan-500/30',
          'transition-all duration-200',
          'shadow-lg'
        )}
      >
        {collapsed ? <ChevronRight className="w-3 h-3" /> : <ChevronLeft className="w-3 h-3" />}
      </button>
    </aside>
  );
}
