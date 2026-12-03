"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { 
  LayoutDashboard, 
  CheckSquare, 
  Trophy, 
  FileText, 
  ShieldCheck,
  BookOpen,
  LayoutGrid,
  Settings,
  LogOut, 
  Menu,
  Zap,
  Clock,
  Download
} from "lucide-react";
import { getLabSession, destroyLabSession } from "@/app/actions/lab-auth";
import { exportToExternalSite } from "@/app/actions/export";
import { getActiveEventAction } from "@/app/actions/events";
import { Event } from "@/types/common";

import { LabSidebarNav } from "@/components/layout/lab-sidebar-nav";
import { AIChatAgent } from "@/components/lab/dashboard/ai-chat-agent";

const navItems = [
  { name: "Overview", path: "/lab/dashboard/terminal", icon: LayoutDashboard },
  { name: "Tasks", path: "/lab/dashboard/kanban", icon: CheckSquare },
  { name: "Leaderboard", path: "/lab/leaderboard", icon: Trophy },
  { name: "War Room", path: "#", icon: LayoutGrid },
  { name: "Project Specs", path: "/lab/specs", icon: FileText },
  { name: "Briefing", path: "/lab/dashboard/briefing", icon: BookOpen },
  { name: "Task Validation", path: "/lab/dashboard/config-sys", icon: ShieldCheck },
  { name: "Project Setup", path: "/lab/config", icon: Settings },
];

export default function LabLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [session, setSession] = useState<{ teamId?: string; role?: string } | null>(null);
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [timeLeft, setTimeLeft] = useState<string>("00:00:00");
  const [activeEvent, setActiveEvent] = useState<Event | null>(null);

  // If they are on the login or lobby page, don't show the heavy navigation
  const isAuthOrLobby = pathname === "/lab/login" || pathname === "/lab/lobby";

  useEffect(() => {
    const fetchSession = async () => {
      const data = await getLabSession();
      setSession(data);
      
      const eventRes = await getActiveEventAction();
      if (eventRes.success && eventRes.event) {
        setActiveEvent(eventRes.event);
      }
    };
    fetchSession();
  }, []);

  // Real-time Countdown logic
  useEffect(() => {
    if (!activeEvent?.end_time) return;

    const timer = setInterval(() => {
      const end = new Date(activeEvent.end_time!).getTime();
      const now = new Date().getTime();
      const diff = end - now;

      if (diff <= 0) {
        setTimeLeft("00:00:00");
        clearInterval(timer);
        return;
      }

      const h = Math.floor(diff / (1000 * 60 * 60));
      const m = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
      const s = Math.floor((diff % (1000 * 60)) / 1000);

      setTimeLeft(
        `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`
      );
    }, 1000);

    return () => clearInterval(timer);
  }, [activeEvent]);

  const handleLogout = async () => {
    await destroyLabSession();
    router.push("/lab/login");
  };

  if (isAuthOrLobby) {
    return (
      <div className="bg-background min-h-screen font-body-main relative">
        {session?.teamId && session?.role && (
          <AIChatAgent 
            teamId={session.teamId} 
            eventId={activeEvent?.id || ""}
            role={session.role as string} 
          />
        )}
        {children}
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-background text-on-surface font-body-main overflow-hidden selection:bg-primary/30 relative">
      
      {/* PERSISTENT AI CHAT AGENT (Rendered at layout root for maximum visibility) */}
      {session?.teamId && session?.role && (
        <AIChatAgent 
          teamId={session.teamId} 
          eventId={activeEvent?.id || ""}
          role={session.role as string} 
        />
      )}

      {/* SIDEBAR (Desktop) */}
      <aside className="hidden md:flex flex-col w-72 border-r border-white/5 bg-zinc-950 z-20 overflow-y-auto custom-scrollbar">
        <div className="p-8 mb-6 border-b border-white/5 bg-white/[0.01]">
          <p className="font-semibold text-white/40 text-xs mb-2 tracking-wider uppercase">Workspace</p>
          <div className="flex items-center gap-3">
            <div className="w-2.5 h-2.5 bg-secondary rounded-full pulse-emerald shadow-[0_0_10px_#10b981]" />
            <h3 className="text-2xl font-black text-white tracking-tight">Participant Portal</h3>
          </div>
        </div>

        {/* TIMER */}
        <div className="px-6 mb-8 shrink-0">
          <div className="bg-white/[0.02] border border-white/5 p-5 rounded-2xl shadow-inner group hover:bg-white/[0.04] transition-all">
            <div className="flex items-center gap-2 mb-2">
              <Clock size={15} className="text-secondary animate-pulse" />
              <span className="text-xs font-bold text-secondary uppercase tracking-wider">Time Remaining</span>
            </div>
            <div className="text-3xl font-black text-white font-data-mono tracking-tight tabular-nums">
              {timeLeft}
            </div>
          </div>
        </div>

        <LabSidebarNav eventId={activeEvent?.id} />

        <div className="mt-auto pt-6 border-t border-white/5 pb-8 bg-white/[0.01] shrink-0">
          <div className="px-6 mb-5">
            <p className="text-xs font-semibold text-white/40 uppercase tracking-wider mb-3">Active User</p>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-secondary/10 border border-secondary/20 flex items-center justify-center text-xs font-bold text-secondary">
                {session?.role === 'LEAD' ? 'LEAD' : 'MEMBER'}
              </div>
              <div>
                <p className="text-xs font-bold text-white font-mono uppercase tracking-tight">{session?.teamId ? session.teamId.substring(0,12) : "Unknown"}</p>
                <p className="text-[11px] font-semibold text-secondary uppercase tracking-wider">Verified Team Access</p>
              </div>
            </div>
          </div>
          <div className="px-6 mb-3">
             <button 
                onClick={async () => {
                  if (!session?.teamId) return;
                  try {
                    await exportToExternalSite(session.teamId, "user@hack-flow.com");
                    alert("Portfolio exported successfully!");
                  } catch (e: any) {
                    alert("Export failed: " + e.message);
                  }
                }}
                disabled={!(activeEvent && (!activeEvent.is_active || (timeLeft.split(':').reduce((acc, val) => acc * 60 + Number(val), 0) < 1800)))}
                className={`w-full py-3.5 font-bold text-xs uppercase tracking-wider border rounded-xl transition-all flex items-center justify-center gap-2.5 active:scale-95 ${
                  (activeEvent && (!activeEvent.is_active || (timeLeft.split(':').reduce((acc, val) => acc * 60 + Number(val), 0) < 1800))) 
                    ? "bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border-emerald-500/20 cursor-pointer" 
                    : "bg-white/5 text-white/20 border-white/5 cursor-not-allowed opacity-50"
                }`}
              >
                <Download size={15} /> Export Portfolio
              </button>
          </div>
          <div className="px-6">
             <button 
                onClick={handleLogout}
                className="w-full py-3.5 bg-red-500/5 hover:bg-red-500/10 text-red-400 font-bold text-xs uppercase tracking-wider border border-red-500/10 rounded-xl transition-all flex items-center justify-center gap-2.5 active:scale-95 cursor-pointer"
              >
                <LogOut size={15} /> Log Out
              </button>
          </div>
        </div>
      </aside>

      {/* MAIN CONTENT AREA */}
      <div className="flex-1 flex flex-col relative min-w-0">
        {/* TOP NAVBAR */}
        <header className="h-16 border-b border-white/5 bg-zinc-950/80 backdrop-blur-xl flex items-center justify-between px-8 z-10">
          <div className="flex items-center gap-8">
            <button className="md:hidden text-white/40 hover:text-white" onClick={() => setIsMobileOpen(!isMobileOpen)}>
              <Menu size={22} />
            </button>
            <div className="hidden md:flex items-center gap-3 text-xs font-semibold text-white/50 uppercase tracking-wider">
              <span className="w-2 h-2 rounded-full bg-secondary pulse-emerald shadow-[0_0_10px_#10b981]"></span>
              System Online
            </div>
          </div>
          
          <div className="flex items-center gap-4">
            <div className="px-4 py-1.5 bg-white text-black rounded-full flex items-center gap-2 shadow-md">
              <Zap size={14} fill="currentColor" className="text-secondary" />
              <span className="text-xs font-bold uppercase tracking-wider">Connected</span>
            </div>
          </div>
        </header>

        {/* PAGE CONTENT CONTAINER */}
        <main className="flex-1 overflow-x-hidden overflow-y-auto bg-[#050505]">
          {children}
        </main>
      </div>

      {/* MOBILE OVERLAY */}
      {isMobileOpen && (
        <div className="md:hidden fixed inset-0 z-50 bg-black/95 backdrop-blur-md p-6 flex flex-col overflow-y-auto">
          <button onClick={() => setIsMobileOpen(false)} className="text-secondary text-sm mb-6 font-semibold tracking-wider uppercase shrink-0 text-left">{"← Close Menu"}</button>
          <nav className="flex-1 space-y-4">
             {navItems.map((item) => {
               const Icon = item.icon;
               return (
                <Link 
                  key={item.name} href={item.path} onClick={() => setIsMobileOpen(false)}
                  className="flex items-center gap-3 text-lg font-bold text-white hover:text-secondary transition-colors"
                >
                  <Icon size={20} className="text-white/60" />
                  <span>{item.name}</span>
                </Link>
               );
             })}
          </nav>
          <div className="mt-auto pb-8">
             <div className="text-xs font-semibold text-white/40 uppercase tracking-wider mb-2">Time Remaining</div>
             <div className="text-3xl font-black text-white font-mono tabular-nums">{timeLeft}</div>
          </div>
        </div>
      )}
    </div>
  );
}
