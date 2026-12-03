// app/dashboard/sync-test/page.tsx
"use client";

import { useState } from "react";
import { testSheetConnection } from "@/app/actions/test-sync";

export default function SyncTestPage() {
  const [url, setUrl] = useState("");
  const [results, setResults] = useState<{ success: boolean; headers?: string[]; error?: string } | null>(null);
  const [loading, setLoading] = useState(false);

  const handleTest = async () => {
    setLoading(true);
    const res = await testSheetConnection(url);
    setResults(res);
    setLoading(false);
  };

  return (
    <div className="p-6 md:p-10 space-y-6 max-w-2xl mx-auto">
      <h1 className="text-2xl md:text-3xl font-bold text-white tracking-tight">
        Registry Sync Test
      </h1>
      
      <div className="space-y-2">
        <label className="text-xs md:text-sm text-slate-300 uppercase font-semibold tracking-wider block">Google Sheet / Google Form URL</label>
        <input 
          type="text" 
          placeholder="https://docs.google.com/spreadsheets/d/..." 
          className="w-full bg-white/5 border border-white/15 rounded-xl p-3.5 text-white text-sm md:text-base focus:outline-none focus:border-emerald-500 transition-all font-sans"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
        />
      </div>

      <button 
        onClick={handleTest}
        disabled={loading}
        className="bg-emerald-500 text-black font-bold uppercase text-sm px-6 py-3.5 rounded-xl hover:bg-emerald-400 disabled:opacity-50 transition-all cursor-pointer"
      >
        {loading ? "Testing Connection..." : "Test Connection"}
      </button>

      {results && (
        <div className={`p-5 rounded-xl border text-sm ${results.success ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-300' : 'bg-red-500/10 border-red-500/20 text-red-300'}`}>
          <p className="font-bold mb-2 uppercase tracking-wide">
            Status: {results.success ? "Connection Established" : "Connection Failed"}
          </p>
          {results.success ? (
            <div className="space-y-2">
              <p className="font-semibold text-white">Detected Sheet Columns ({results.headers?.length}):</p>
              <ul className="list-disc list-inside space-y-1 text-slate-300 text-sm">
                {results.headers?.map((h: string, i: number) => (
                  <li key={i}>{h}</li>
                ))}
              </ul>
            </div>
          ) : (
            <p className="text-red-400">Error: {results.error}</p>
          )}
        </div>
      )}
    </div>
  );
}
