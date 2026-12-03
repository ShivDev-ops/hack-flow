"use client";

import { useState } from "react";
import { ingestParticipants } from "@/app/actions/ingest";
import { updateEventMapping } from "@/app/actions/events";
import { User, Users, Loader2, Zap, Archive } from "lucide-react";

interface RegistryUplinkProps {
  headers: string[];
  maxMembers: number;
  eventId: string;
  sheetUrl: string;
  onComplete: () => void;
}

export function RegistryUplink({ headers, maxMembers, eventId, sheetUrl, onComplete }: RegistryUplinkProps) {
  const [loading, setLoading] = useState(false);
  const [shouldPurge, setShouldPurge] = useState(false);
  const [mapping, setMapping] = useState<Record<string, string>>({ team_name: "" });

  const renderSelect = (key: string, label: string) => (
    <div className="space-y-2.5 w-full">
      <label className="text-sm md:text-base font-bold text-white/90 tracking-wide block">
        {label}
      </label>
      <div className="relative">
        <select 
          className="bg-zinc-900 border-2 border-white/20 rounded-2xl px-5 py-4 text-base md:text-lg text-white font-medium outline-none w-full focus:border-secondary focus:ring-2 focus:ring-secondary/20 transition-all font-sans hover:border-white/40 cursor-pointer shadow-inner" 
          value={mapping[key] || ""}
          onChange={e => setMapping({...mapping, [key]: e.target.value})}
        >
          <option value="" className="bg-zinc-900 text-white/50 text-base py-2">Select Google Form / Sheet Column</option>
          {headers.filter(h => h.trim() !== "").map((h: string, idx: number) => (
            <option key={`${h}-${idx}`} value={h} className="bg-zinc-900 text-white text-base py-2">
              {h}
            </option>
          ))}
        </select>
      </div>
    </div>
  );

  const renderMemberMapping = (index: number, isLeader: boolean) => {
    const key = isLeader ? "leader" : `m${index + 1}`;
    const label = isLeader ? "Team Leader" : `Team Member ${index + 1}`;
    return (
      <div key={key} className="p-8 glass-panel rim-light rounded-[2rem] space-y-6 bg-white/[0.02] border border-white/10 hover:border-secondary/30 transition-all duration-300">
        <div className="flex items-center justify-between pb-3 border-b border-white/10">
          <p className="text-base md:text-lg font-black text-secondary uppercase flex items-center gap-3 tracking-wide">
            {isLeader ? <User size={22} className="text-secondary"/> : <Users size={22} className="text-secondary"/>} 
            <span>{label}</span>
          </p>
          {isLeader ? (
            <span className="text-emerald-300 bg-emerald-500/20 border border-emerald-500/30 px-3.5 py-1.5 rounded-lg text-xs md:text-sm font-bold tracking-wider">
              REQUIRED
            </span>
          ) : (
            <span className="text-white/60 bg-white/10 border border-white/15 px-3.5 py-1.5 rounded-lg text-xs md:text-sm font-bold tracking-wider">
              OPTIONAL
            </span>
          )}
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {renderSelect(`${key}_name`, "Full Name")}
          {renderSelect(`${key}_reg`, "Registration / Student ID")}
          {renderSelect(`${key}_email`, "Email Address")}
          {renderSelect(`${key}_phone`, "Phone Number")}
        </div>
      </div>
    );
  };

  const handleSubmit = async () => {
    setLoading(true);
    
    // Save mapping to the event record for future background syncs
    await updateEventMapping(eventId, mapping, sheetUrl);

    const res = await ingestParticipants(eventId, sheetUrl, mapping, shouldPurge, maxMembers);
    if (res.success) onComplete(); else alert("Error: " + res.error);
    setLoading(false);
  };

  return (
    <div className="space-y-8 max-h-[72vh] overflow-y-auto pr-2 custom-scrollbar p-1">
      <header className="flex justify-between items-start gap-4 pb-4 border-b border-white/10">
        <div>
          <div className="flex items-center gap-2.5 mb-2.5">
            <div className="w-2.5 h-2.5 bg-secondary rounded-full pulse-emerald shadow-[0_0_10px_#4edea3]" />
            <span className="text-sm font-bold text-secondary uppercase tracking-wider">Step 2: Uplink Synchronization (Field Mapping)</span>
          </div>
          <h2 className="text-3xl md:text-4xl font-black text-white uppercase italic tracking-tight leading-tight">Uplink Synchronization</h2>
          <p className="text-base text-white/70 font-medium mt-1.5">Map your Google Form response columns to the participant database fields</p>
        </div>
      </header>
      
      {/* Global Team & Transaction Mapping */}
      <div className="p-8 glass-panel rim-light rounded-3xl space-y-6 bg-white/[0.02] border border-white/10 hover:border-secondary/30 transition-all duration-300">
        <div className="pb-3 border-b border-white/10">
          <h4 className="text-base md:text-lg font-black text-secondary uppercase flex items-center gap-2.5 tracking-wide">
            <Zap size={20} className="text-secondary" /> Global Team & Payment Info
          </h4>
        </div>
        <div className="grid grid-cols-1 gap-6">
          {renderSelect("team_name", "Team Designation / Team Name Column")}
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {renderSelect("payment_id", "Transaction / Payment ID (TXID)")}
          {renderSelect("payment_url", "Payment Capture Screenshot URL")}
        </div>
      </div>

      <div className="space-y-6">
        {renderMemberMapping(0, true)}
        {Array.from({ length: maxMembers - 1 }).map((_, i) => renderMemberMapping(i + 1, false))}
      </div>
      
      <div className="p-6 bg-red-500/10 border-2 border-red-500/20 rounded-2xl flex justify-between items-center cursor-pointer hover:bg-red-500/15 transition-all duration-300 group" onClick={() => setShouldPurge(!shouldPurge)}>
        <div className="flex items-center gap-4">
          <div className={`p-3.5 rounded-xl transition-colors ${shouldPurge ? 'bg-red-500/30 text-red-300' : 'bg-white/10 text-white/50'}`}>
            <Archive size={24} />
          </div>
          <div>
            <p className="text-base font-bold text-red-400 uppercase tracking-wide">Purge Existing Registry Before Ingestion</p>
            <p className="text-sm text-white/60 font-normal mt-0.5">Wipe all existing participants and teams for this event before syncing this new sheet</p>
          </div>
        </div>
        <div className={`w-12 h-7 rounded-full relative transition-all duration-300 ${shouldPurge ? 'bg-red-500' : 'bg-white/20'}`}>
          <div className={`absolute top-1 w-5 h-5 bg-white rounded-full transition-all duration-300 ${shouldPurge ? 'right-1' : 'left-1'}`} />
        </div>
      </div>

      <button 
        onClick={handleSubmit} 
        disabled={loading || !mapping.team_name || !mapping.leader_reg} 
        className="w-full bg-secondary hover:bg-[#5affb4] py-5 rounded-2xl text-black font-black uppercase text-base tracking-wider flex items-center justify-center gap-3 transition-all shadow-[0_0_30px_rgba(78,222,163,0.3)] active:scale-95 disabled:bg-white/10 disabled:text-white/30 cursor-pointer mt-8"
      >
        {loading ? <Loader2 className="animate-spin" size={24} /> : <><Zap size={22} fill="currentColor" /> Confirm Mapping & Initialize Nodes</>}
      </button>
    </div>
  );
}
