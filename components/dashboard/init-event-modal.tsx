"use client";

import { useState, useEffect } from "react";
import { X, Link as LinkIcon, Loader2, ChevronRight, CheckCircle2 } from "lucide-react";
import { createEventAction } from "@/app/actions/events";
import { testSheetConnection } from "@/app/actions/ingest";
import { RegistryUplink } from "./registry-uplink";

const getLocalISOString = (date: Date) => {
  const offset = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
};

export function InitEventModal({ isOpen, onClose }: { isOpen: boolean, onClose: () => void }) {
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [eventId, setEventId] = useState<string | null>(null);
  const [headers, setHeaders] = useState<string[]>([]);
  
  const [formData, setFormData] = useState({ 
    name: "", 
    url: "", 
    max_size: 4,
    start_time: "",
    end_time: ""
  });

  useEffect(() => {
    setFormData(prev => ({
      ...prev,
      start_time: getLocalISOString(new Date()),
      end_time: getLocalISOString(new Date(Date.now() + 48 * 60 * 60 * 1000))
    }));
  }, []);

  if (!isOpen) return null;

  const handleConnect = async () => {
    setError(null);
    setLoading(true);
    const sheetRes = await testSheetConnection(formData.url);
    if (sheetRes.success && sheetRes.headers) {
      const eventRes = await createEventAction(
        formData.name, 
        formData.max_size,
        new Date(formData.start_time).toISOString(),
        new Date(formData.end_time).toISOString(),
        formData.url
      );
      
      if (eventRes.success && eventRes.event) {
        setEventId(eventRes.event.id);
        setHeaders(sheetRes.headers);
        setStep(2);
      } else {
        setError(eventRes.error || "Event initialization failed.");
      }
    } else {
      setError(sheetRes.error || "Could not connect to Google Sheet.");
    }
    setLoading(false);
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/90 backdrop-blur-md p-4">
      <div className={`bg-[#09090b] border border-white/10 w-full ${step === 2 ? 'max-w-4xl' : 'max-w-[620px]'} rounded-3xl overflow-hidden shadow-2xl animate-in zoom-in-95 duration-200 transition-all`}>
        <div className="p-6 md:p-10">
          {step === 1 && (
            <div className="space-y-6">
              <header className="space-y-1.5 flex justify-between items-start">
                <div>
                  <h2 className="text-3xl font-black text-white tracking-tight">Telemetry Config</h2>
                  <p className="text-base text-white/60 font-medium">Connect Google Form / Google Sheet for participant syncing</p>
                </div>
                <button onClick={onClose} className="text-white/40 hover:text-white transition-colors p-1"><X size={24}/></button>
              </header>

              {error && (
                <div className="p-4 bg-red-500/10 border border-red-500/20 rounded-xl text-sm text-red-400 font-semibold">
                  {error}
                </div>
              )}

              <div className="space-y-5">
                <div className="space-y-2">
                  <label className="text-sm md:text-base font-bold text-white/90 uppercase tracking-wider block ml-1">
                    Event Name
                  </label>
                  <input 
                    className="w-full bg-white/[0.04] border border-white/15 rounded-2xl px-5 py-4 text-base md:text-lg text-white placeholder:text-white/30 focus:border-white/50 focus:bg-white/[0.08] outline-none transition-all" 
                    placeholder="e.g. HackVIT 2026" 
                    value={formData.name} 
                    onChange={e => setFormData({...formData, name: e.target.value})} 
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-sm md:text-base font-bold text-white/90 uppercase tracking-wider block ml-1">
                    Google Form / Sheet URL
                  </label>
                  <div className="relative">
                    <LinkIcon className="absolute left-5 top-1/2 -translate-y-1/2 text-white/40" size={20} />
                    <input 
                      className="w-full bg-white/[0.04] border border-white/15 rounded-2xl pl-14 pr-5 py-4 text-base md:text-lg text-white placeholder:text-white/30 focus:border-white/50 focus:bg-white/[0.08] outline-none transition-all" 
                      placeholder="https://docs.google.com/spreadsheets/d/..." 
                      value={formData.url} 
                      onChange={e => setFormData({...formData, url: e.target.value})} 
                    />
                  </div>
                </div>
                
                <div className="space-y-2">
                  <label className="text-sm md:text-base font-bold text-white/90 uppercase tracking-wider block ml-1">
                    Maximum Members Per Team
                  </label>
                  <input 
                    type="number" 
                    min="1" 
                    className="w-full bg-white/[0.04] border border-white/15 rounded-2xl px-5 py-4 text-base md:text-lg text-white focus:border-white/50 focus:bg-white/[0.08] outline-none transition-all" 
                    value={formData.max_size || ""} 
                    onChange={e => {
                      const val = parseInt(e.target.value);
                      setFormData({...formData, max_size: isNaN(val) ? 0 : val});
                    }} 
                  />
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div className="space-y-2">
                    <label className="text-sm md:text-base font-bold text-white/90 uppercase tracking-wider block ml-1">
                      Start Time
                    </label>
                    <input 
                      type="datetime-local" 
                      className="w-full bg-white/[0.04] border border-white/15 rounded-2xl px-5 py-4 text-base text-white focus:border-white/50 focus:bg-white/[0.08] outline-none transition-all font-sans" 
                      value={formData.start_time} 
                      onChange={e => setFormData({...formData, start_time: e.target.value})} 
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm md:text-base font-bold text-white/90 uppercase tracking-wider block ml-1">
                      End Time
                    </label>
                    <input 
                      type="datetime-local" 
                      className="w-full bg-white/[0.04] border border-white/15 rounded-2xl px-5 py-4 text-base text-white focus:border-white/50 focus:bg-white/[0.08] outline-none transition-all font-sans" 
                      value={formData.end_time} 
                      onChange={e => setFormData({...formData, end_time: e.target.value})} 
                    />
                  </div>
                </div>
              </div>

              <button 
                onClick={handleConnect} 
                disabled={loading || !formData.name || !formData.url || !formData.start_time || !formData.end_time || formData.max_size < 1} 
                className="w-full bg-white hover:bg-zinc-200 py-4.5 rounded-2xl text-black font-black uppercase text-base flex items-center justify-center gap-2.5 transition-all shadow-lg active:scale-95 disabled:opacity-40 disabled:active:scale-100 cursor-pointer mt-4"
              >
                {loading ? <Loader2 className="animate-spin" size={20} /> : <>Connect Sheet & Map Columns <ChevronRight size={20} /></>}
              </button>
            </div>
          )}
          {step === 2 && eventId && (
            <RegistryUplink 
              headers={headers} 
              maxMembers={formData.max_size} 
              eventId={eventId} 
              sheetUrl={formData.url} 
              onComplete={() => setStep(3)} 
            />
          )}
          {step === 3 && (
             <div className="text-center space-y-4 py-10 animate-in zoom-in duration-500">
               <CheckCircle2 size={64} className="text-emerald-400 mx-auto" />
               <h2 className="text-3xl font-black text-white tracking-tight">Sync Completed</h2>
               <p className="text-base text-white/70">Registry ingestion is complete. Teams and participants are ready.</p>
               <button onClick={onClose} className="w-full bg-white text-black font-black py-4.5 rounded-xl uppercase text-base mt-4 hover:bg-zinc-200 transition-colors cursor-pointer">Enter Dashboard</button>
             </div>
          )}
        </div>
      </div>
    </div>
  );
}
