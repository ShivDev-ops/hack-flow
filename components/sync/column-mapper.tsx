"use client";

import { useState } from "react";

// The fields our database needs
const SYSTEM_FIELDS = [
  { id: "team_name", label: "Team Name" },
  { id: "team_size", label: "Number of Participants" },
  { id: "leader_name", label: "Leader Full Name" },
  { id: "leader_reg", label: "Leader Registration Number" },
  { id: "payment_id", label: "Transaction / Payment ID" },
  { id: "payment_url", label: "Payment Screenshot (URL)" },
];

export function ColumnMapper({ headers, onSave }: { headers: string[], onSave: (map: Record<string, string>) => void }) {
  const [mapping, setMapping] = useState<Record<string, string>>({});

  const handleSelect = (systemField: string, sheetHeader: string) => {
    setMapping(prev => ({ ...prev, [systemField]: sheetHeader }));
  };

  return (
    <div className="bg-white/5 border border-white/10 rounded-2xl p-6 md:p-8 space-y-6">
      <div className="border-b border-white/10 pb-4">
        <h3 className="text-xl font-bold text-white tracking-tight">Data Field Mapping</h3>
        <p className="text-sm text-slate-300 mt-1">Match your Google Sheet / Google Form response columns to the Registry fields.</p>
      </div>

      <div className="grid gap-4">
        {SYSTEM_FIELDS.map((field) => (
          <div key={field.id} className="flex flex-col sm:flex-row sm:items-center justify-between bg-black/40 p-4 rounded-xl border border-white/5 gap-3">
            <label className="text-sm md:text-base font-semibold text-slate-200">{field.label}</label>
            <select 
              className="bg-zinc-900 text-white text-sm md:text-base border border-white/20 rounded-xl px-4 py-2.5 focus:border-emerald-500 outline-none w-full sm:w-1/2 cursor-pointer font-sans"
              onChange={(e) => handleSelect(field.id, e.target.value)}
              value={mapping[field.id] || ""}
            >
              <option value="" className="text-slate-400">-- Select Column --</option>
              {headers.map(h => <option key={h} value={h} className="text-white bg-zinc-900">{h}</option>)}
            </select>
          </div>
        ))}
      </div>

      <button 
        onClick={() => onSave(mapping)}
        disabled={Object.keys(mapping).length < SYSTEM_FIELDS.length}
        className="w-full bg-emerald-500 text-black font-bold py-3.5 rounded-xl uppercase text-sm hover:bg-emerald-400 disabled:opacity-30 transition-all cursor-pointer"
      >
        Confirm & Initialize Node
      </button>
    </div>
  );
}
