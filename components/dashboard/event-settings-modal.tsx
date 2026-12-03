"use client";

import { useState, useEffect } from "react";
import { X, Save, Clock, Users, Loader2 } from "lucide-react";
import { updateEventSettingsAction } from "@/app/actions/events";
import { Event } from "@/types/common";

export function EventSettingsModal({ event, isOpen, onClose }: { event: Event, isOpen: boolean, onClose: () => void }) {
  const [loading, setLoading] = useState(false);

  const [formData, setFormData] = useState({
    start_time: "",
    end_time: "",
    max_team_size: event.max_members || 4, 
    is_active: event.is_active ?? true,
  });

  useEffect(() => {
    const formatLocal = (dateString: string | null) => {
      if (!dateString) return "";
      const d = new Date(dateString);
      const offset = d.getTimezoneOffset() * 60000;
      return new Date(d.getTime() - offset).toISOString().slice(0, 16);
    };

    setFormData(prev => ({
      ...prev,
      start_time: formatLocal(event.start_time),
      end_time: formatLocal(event.end_time)
    }));
  }, [event]);

  if (!isOpen) return null;

  const handleSave = async () => {
    setLoading(true);
    const res = await updateEventSettingsAction(event.id, {
        start_time: new Date(formData.start_time).toISOString(),
        end_time: new Date(formData.end_time).toISOString(),
        max_team_size: formData.max_team_size,
        is_active: formData.is_active
    }); 
    if (res.success) {
      onClose();
      window.location.reload();
    } else {
      alert("Config Failure: " + res.error);
    }
    setLoading(false);
  };

  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/90 backdrop-blur-md p-4">
      <div className="bg-[#09090b] border border-white/10 w-full max-w-[620px] rounded-3xl overflow-hidden shadow-2xl animate-in zoom-in-95 duration-200">
        
        {/* Header */}
        <div className="flex justify-between items-center p-6 md:p-8 border-b border-white/10 bg-white/[0.02]">
          <span className="text-base md:text-lg font-bold text-white tracking-wide flex items-center gap-3">
            <div className={`w-2.5 h-2.5 rounded-full ${formData.is_active ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]' : 'bg-white/20'}`} />
            Telemetry Config // {event.name}
          </span>
          <button onClick={onClose} className="text-white/40 hover:text-white transition-colors p-1 cursor-pointer">
            <X size={22} />
          </button>
        </div>

        {/* Form Body */}
        <div className="p-6 md:p-8 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-2">
              <label className="text-sm md:text-base font-bold text-white/90 uppercase tracking-wider block ml-1">
                Start Time
              </label>
              <div className="relative">
                <Clock className="absolute left-4 top-1/2 -translate-y-1/2 text-white/40" size={18} />
                <input 
                  type="datetime-local"
                  className="w-full bg-white/[0.04] border border-white/15 rounded-2xl pl-12 pr-4 py-3.5 text-base text-white focus:border-white/50 focus:bg-white/[0.08] outline-none font-sans transition-all"
                  value={formData.start_time}
                  onChange={(e) => setFormData({...formData, start_time: e.target.value})}
                />
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-sm md:text-base font-bold text-white/90 uppercase tracking-wider block ml-1">
                End Time
              </label>
              <div className="relative">
                <Clock className="absolute left-4 top-1/2 -translate-y-1/2 text-white/40" size={18} />
                <input 
                  type="datetime-local"
                  className="w-full bg-white/[0.04] border border-white/15 rounded-2xl pl-12 pr-4 py-3.5 text-base text-white focus:border-white/50 focus:bg-white/[0.08] outline-none font-sans transition-all"
                  value={formData.end_time}
                  onChange={(e) => setFormData({...formData, end_time: e.target.value})}
                />
              </div>
            </div>
          </div>

          <div className="space-y-5">
            <div className="space-y-2">
              <label className="text-sm md:text-base font-bold text-white/90 uppercase tracking-wider block ml-1">
                Max Team Size
              </label>
              <div className="relative">
                <Users className="absolute left-4 top-1/2 -translate-y-1/2 text-white/40" size={18} />
                <input 
                  type="number"
                  min="1"
                  className="w-full bg-white/[0.04] border border-white/15 rounded-2xl pl-12 pr-4 py-3.5 text-base text-white focus:border-white/50 focus:bg-white/[0.08] outline-none font-sans transition-all"
                  placeholder="4"
                  value={formData.max_team_size || ""}
                  onChange={(e) => {
                    const val = parseInt(e.target.value);
                    setFormData({...formData, max_team_size: isNaN(val) ? 0 : val})
                  }}
                />
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-sm md:text-base font-bold text-white/90 uppercase tracking-wider block ml-1">
                System Status
              </label>
              <button 
                onClick={() => setFormData({...formData, is_active: !formData.is_active})}
                className={`w-full flex items-center justify-between p-4.5 rounded-2xl border transition-all cursor-pointer ${
                  formData.is_active 
                  ? 'bg-white/[0.05] border-white/20 text-white' 
                  : 'bg-black border-white/10 text-white/40'
                }`}
              >
                <div className="flex items-center gap-3">
                  <div className={`w-3 h-3 rounded-full ${formData.is_active ? 'bg-emerald-400 animate-pulse' : 'bg-white/20'}`} />
                  <span className="text-sm md:text-base font-bold uppercase tracking-wider">{formData.is_active ? 'Active / Live' : 'Offline / Inactive'}</span>
                </div>
                <div className={`w-12 h-6 rounded-full relative transition-colors ${formData.is_active ? 'bg-emerald-500' : 'bg-white/15'}`}>
                  <div className={`absolute top-1 w-4 h-4 rounded-full transition-all ${formData.is_active ? 'right-1 bg-black' : 'left-1 bg-white/60'}`} />
                </div>
              </button>
            </div>
          </div>

          <button 
            onClick={handleSave}
            disabled={loading || !formData.start_time || !formData.end_time || formData.max_team_size < 1}
            className="w-full bg-white hover:bg-zinc-200 disabled:bg-white/10 disabled:text-white/40 disabled:opacity-50 text-black font-black py-4.5 rounded-2xl uppercase text-base flex items-center justify-center gap-2.5 transition-all shadow-lg active:scale-95 disabled:active:scale-100 cursor-pointer"
          >
            {loading ? <Loader2 className="animate-spin" size={20} /> : <><Save size={20} /> Commit Configuration</>}
          </button>
        </div>
      </div>
    </div>
  );
}
