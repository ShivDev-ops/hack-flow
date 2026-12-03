"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { 
  LayoutDashboard, 
  CheckSquare, 
  Trophy, 
  FileText, 
  ShieldCheck,
  BookOpen,
  LayoutGrid,
  Settings
} from "lucide-react";

export function LabSidebarNav({ eventId }: { eventId?: string | null }) {
  const pathname = usePathname();

  const navItems = [
    { name: "Overview", path: "/lab/dashboard/terminal", icon: LayoutDashboard },
    { name: "Tasks", path: "/lab/dashboard/kanban", icon: CheckSquare },
    { name: "Leaderboard", path: "/lab/leaderboard", icon: Trophy },
    { name: "War Room", path: eventId ? `/war-room/${eventId}` : "#", icon: LayoutGrid },
    { name: "Project Specs", path: "/lab/specs", icon: FileText },
    { name: "Briefing", path: "/lab/dashboard/briefing", icon: BookOpen },
    { name: "Task Validation", path: "/lab/dashboard/config-sys", icon: ShieldCheck },
    { name: "Project Setup", path: "/lab/config", icon: Settings },
  ];

  return (
    <nav className="flex-1 space-y-1.5 px-4">
      {navItems.map((item) => {
        const isActive = pathname === item.path;
        const Icon = item.icon;
        return (
          <Link
            key={item.name}
            href={item.path}
            className={`flex items-center gap-3.5 px-4 py-3 rounded-xl transition-all ${
              isActive
                ? "bg-white text-black font-bold shadow-sm"
                : "text-white/60 hover:text-white hover:bg-white/5 font-medium"
            }`}
          >
            <Icon size={18} className={isActive ? "text-black" : "text-white/50"} />
            <span className="text-sm font-semibold tracking-wide">
              {item.name}
            </span>
          </Link>
        );
      })}
    </nav>
  );
}
