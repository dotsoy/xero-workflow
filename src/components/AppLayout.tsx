import {
    LayoutDashboard,
    Settings,
    LogOut,
    Mail,
    Plus,
    X,
    Menu
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useState } from 'react';

interface AppLayoutProps {
    children: React.ReactNode;
    sidebar?: React.ReactNode;
    isSettingsOpen?: boolean;
    onToggleSettings?: () => void;
    onConnect?: () => void;
    isConnected?: boolean;
}

export function AppLayout({
    children,
    onToggleSettings,
    onConnect,
    isConnected = false
}: AppLayoutProps) {
    return (
        <div className="flex h-screen w-full overflow-hidden bg-slate-50 text-slate-900 font-sans selection:bg-indigo-100 selection:text-indigo-900">
            {/* Sidebar */}
            <aside className="flex flex-col w-[260px] border-r border-slate-200 bg-white/50 backdrop-blur-xl h-full flex-shrink-0 z-20 transition-all duration-300">
                {/* Logo Area */}
                <div className="h-14 flex items-center px-4 border-b border-slate-100/50">
                    <div className="flex items-center gap-2.5">
                        <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 shadow-sm shadow-indigo-200">
                            <Mail className="h-4.5 w-4.5 text-white" />
                        </div>
                        <span className="font-bold text-base tracking-tight text-slate-900">
                            Xero<span className="text-indigo-600 font-extrabold">Flow</span>
                        </span>
                    </div>
                </div>

                {/* Navigation */}
                <div className="flex-1 flex flex-col gap-1 p-3 overflow-y-auto">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 px-3 py-2">
                        Workspace
                    </div>

                    <button className="flex items-center gap-2.5 px-3 py-2 rounded-lg bg-indigo-50 text-indigo-700 font-medium text-sm transition-colors">
                        <LayoutDashboard className="h-4.5 w-4.5" />
                        <span>Emails & Bills</span>
                    </button>

                    {/* Placeholder for future nav items */}
                    {/* <button className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-slate-600 hover:bg-slate-100/80 font-medium text-sm transition-colors">
                        <FileText className="h-4.5 w-4.5" />
                        <span>History</span>
                    </button> */}
                </div>

                {/* Footer / Account */}
                <div className="p-3 border-t border-slate-100/50 bg-slate-50/30">
                    {isConnected ? (
                        <div className="flex flex-col gap-2">
                            <div className="flex items-center gap-2.5 px-3 py-2 rounded-lg border border-slate-200 bg-white shadow-sm">
                                <div className="h-6 w-6 rounded-full bg-green-100 flex items-center justify-center">
                                    <div className="h-2 w-2 rounded-full bg-green-500 animate-pulse" />
                                </div>
                                <span className="text-xs font-semibold text-slate-700 truncate flex-1">
                                    Gmail Connected
                                </span>
                            </div>
                        </div>
                    ) : (
                        <button
                            onClick={onConnect}
                            className="flex w-full items-center justify-center gap-2 px-3 py-2.5 rounded-lg bg-slate-900 text-white shadow-sm hover:bg-slate-800 transition-all font-medium text-sm"
                        >
                            <Plus className="h-4 w-4" />
                            <span>Connect Gmail</span>
                        </button>
                    )}

                    <button
                        onClick={onToggleSettings}
                        className="flex w-full items-center gap-2.5 px-3 py-2 mt-2 rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-900 font-medium text-sm transition-colors"
                    >
                        <Settings className="h-4.5 w-4.5" />
                        <span>Settings</span>
                    </button>
                </div>
            </aside>

            {/* Main Content */}
            <main className="flex-1 flex flex-col min-w-0 bg-slate-50 relative overflow-hidden">
                {children}
            </main>
        </div>
    );
}
