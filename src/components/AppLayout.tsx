import {
    LayoutDashboard,
    Settings,
    Mail,
    Plus
} from 'lucide-react';
import { cn } from '@/lib/utils';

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
        <div className="flex h-screen w-full overflow-hidden bg-[#FAFBFC]">
            {/* Sidebar */}
            <aside className="flex flex-col w-64 border-r border-[#DFE1E6] bg-white h-full flex-shrink-0 z-20">
                {/* Logo Area */}
                <div className="h-16 flex items-center px-6 border-b border-[#EBECF0]">
                    <div className="flex items-center gap-3">
                        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#0052CC]">
                            <Mail className="h-5 w-5 text-white" />
                        </div>
                        <span className="font-bold text-lg text-[#253858]">
                            Xero<span className="text-[#0052CC]">Flow</span>
                        </span>
                    </div>
                </div>

                {/* Navigation */}
                <div className="flex-1 flex flex-col gap-1 p-4 overflow-y-auto">
                    <div className="text-xs font-bold uppercase tracking-wider text-[#7A869A] px-3 py-2">
                        Workspace
                    </div>

                    <button className="flex items-center gap-3 px-3 py-2.5 rounded bg-[#DEEBFF] text-[#0747A6] font-semibold text-sm transition-colors">
                        <LayoutDashboard className="h-5 w-5" />
                        <span>Emails & Bills</span>
                    </button>
                </div>

                {/* Footer / Account */}
                <div className="p-4 border-t border-[#EBECF0]">
                    {isConnected ? (
                        <div className="flex flex-col gap-3">
                            <div className="flex items-center gap-3 px-3 py-2.5 rounded border border-[#DFE1E6] bg-[#E3FCEF]">
                                <div className="h-6 w-6 rounded-full bg-[#00875A] flex items-center justify-center">
                                    <div className="h-2 w-2 rounded-full bg-white" />
                                </div>
                                <span className="text-sm font-semibold text-[#006644] truncate flex-1">
                                    Gmail Connected
                                </span>
                            </div>
                        </div>
                    ) : (
                        <button
                            onClick={onConnect}
                            className="flex w-full items-center justify-center gap-2 px-4 py-2.5 rounded bg-[#0052CC] text-white hover:bg-[#0747A6] transition-all font-semibold text-sm shadow-sm"
                        >
                            <Plus className="h-4 w-4" />
                            <span>Connect Gmail</span>
                        </button>
                    )}

                    <button
                        onClick={onToggleSettings}
                        className="flex w-full items-center gap-3 px-3 py-2.5 mt-2 rounded text-[#505F79] hover:bg-[#EBECF0] font-medium text-sm transition-colors"
                    >
                        <Settings className="h-5 w-5" />
                        <span>Settings</span>
                    </button>
                </div>
            </aside>

            {/* Main Content */}
            <main className="flex-1 flex flex-col min-w-0 bg-[#FAFBFC] relative overflow-hidden">
                {children}
            </main>
        </div>
    );
}
