"use client";

import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { 
  Network, 
  GitBranch, 
  Globe, 
  Database, 
  Loader2, 
  CheckCircle2,
  ShieldAlert,
  Terminal,
  Zap,
  Info,
  HelpCircle
} from "lucide-react";
import { getLabSession } from "@/app/actions/lab-auth";
import { getTeamConfig, updateTeamConfig, verifyTeamSync, toggleShowcaseAudit } from "@/app/actions/lab-config";

export default function LabConfigPage() {
  const [loading, setLoading] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [showcaseLoading, setShowcaseLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [showVerifyModal, setShowVerifyModal] = useState(false);
  const [showHelpModal, setShowHelpModal] = useState(false);
  const [syncCount, setSyncCount] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [teamId, setTeamId] = useState<string | null>(null);
  const [readableId, setReadableId] = useState<string | null>(null);
  const [appUrl, setAppUrl] = useState("");
  const [showcaseEnabled, setShowcaseEnabled] = useState(false);

  const [formData, setFormData] = useState({
    repoUrl: "",
    deploymentUrl: "",
    dbConnection: ""
  });

  useEffect(() => {
    async function init() {
      setAppUrl(window.location.origin);
      const session = await getLabSession();
      if (session?.teamId) {
        setTeamId(session.teamId);
        const res = await getTeamConfig(session.teamId);
        if (res.success && res.config) {
          setReadableId(res.config.readable_id);
          setShowcaseEnabled(!!(res.config as any).showcase_audit);
          setFormData({
            repoUrl: res.config.repo_url || "",
            deploymentUrl: res.config.deployment_url || "",
            dbConnection: res.config.db_connection || ""
          });
        }
      }
    }
    init();
  }, []);

  const handleToggleShowcase = async () => {
    if (!teamId) return;
    setShowcaseLoading(true);
    const res = await toggleShowcaseAudit(teamId, !showcaseEnabled);
    if (res.success) {
      setShowcaseEnabled(!showcaseEnabled);
    } else {
      alert(res.error);
    }
    setShowcaseLoading(false);
  };

  const ensureProtocol = (url: string) => {
    if (!url) return url;
    if (!url.startsWith('http://') && !url.startsWith('https://')) {
      return `https://${url}`;
    }
    return url;
  };

  const handleUrlChange = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleBlur = (field: string) => {
    const value = (formData as any)[field];
    if (value && !value.startsWith('http://') && !value.startsWith('https://')) {
      setFormData(prev => ({ ...prev, [field]: `https://${value}` }));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!teamId) return;

    setLoading(true);
    setError(null);

    // Final check on submit
    const repoUrl = ensureProtocol(formData.repoUrl);
    const deploymentUrl = ensureProtocol(formData.deploymentUrl);
    const dbConnection = ensureProtocol(formData.dbConnection);

    const res = await updateTeamConfig(
      teamId, 
      repoUrl, 
      deploymentUrl, 
      dbConnection
    );

    setLoading(false);
    if (res.success) {
      setSuccess(true);
      setShowVerifyModal(true);
      handleVerify(); // Auto-verify on open
      setTimeout(() => setSuccess(false), 3000);
    } else {
      setError(res.error || "Failed to update configuration");
    }
  };

  const handleVerify = async () => {
    if (!teamId) return;
    setVerifying(true);
    const res = await verifyTeamSync(teamId);
    if (res.success) {
      setSyncCount(res.count ?? 0);
    }
    setVerifying(false);
  };

  return (
    <div className="min-h-screen bg-background text-white p-6 md:p-10 flex flex-col items-center custom-scrollbar">
      <div className="max-w-4xl w-full space-y-10">
        
        <header className="border-b border-white/5 pb-8">
          <div className="flex items-center gap-4 mb-3">
            <div className="w-12 h-12 rounded-2xl bg-secondary/10 flex items-center justify-center border border-secondary/20 rim-light">
              <Network className="text-secondary" size={24} />
            </div>
            <div>
              <h1 className="text-3xl md:text-4xl font-black uppercase tracking-tight leading-none">Project Setup</h1>
              <p className="text-xs text-white/50 uppercase tracking-wider mt-2 font-medium">Repository, Deployment & Telemetry Synchronization</p>
            </div>
          </div>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-5 gap-10">
          
          {/* CONFIG FORM */}
          <div className="lg:col-span-3 space-y-8">
            <motion.div 
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="glass-panel rim-light rounded-[2.5rem] p-8 md:p-10 shadow-2xl space-y-8"
            >
              <div className="bg-secondary/5 border border-secondary/10 rounded-2xl p-5 flex gap-4 items-start">
                <Info size={20} className="text-secondary mt-0.5 shrink-0" />
                <p className="text-xs text-white/70 leading-relaxed font-semibold tracking-wide">
                  Connect your <span className="text-secondary font-bold">Primary GitHub Repository</span> to activate the live feed and automated progress tracking.
                </p>
              </div>

              <form onSubmit={handleSubmit} className="space-y-6">
                {error && (
                  <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-4 text-xs text-red-400 font-semibold tracking-wide">
                    {error}
                  </div>
                )}
                
                {/* GitHub Repo */}
                <div className="space-y-2.5">
                  <label className="text-xs md:text-sm font-semibold uppercase text-white/80 tracking-wider flex items-center gap-2 ml-1">
                    <GitBranch size={16} className="text-secondary" /> Primary GitHub Repository
                  </label>
                  <div className="relative group">
                    <input 
                      type="text"
                      style={{ colorScheme: 'dark' }}
                      className="w-full bg-black/40 border border-white/15 rounded-2xl px-5 py-4 text-sm md:text-base text-white focus:border-secondary outline-none font-sans transition-all placeholder:text-white/20 group-hover:border-white/30"
                      placeholder="https://github.com/org/repo"
                      value={formData.repoUrl}
                      onChange={(e) => handleUrlChange('repoUrl', e.target.value)}
                      onBlur={() => handleBlur('repoUrl')}
                    />
                  </div>
                </div>

                {/* Deployment URL */}
                <div className="space-y-2.5">
                  <label className="text-xs md:text-sm font-semibold uppercase text-white/80 tracking-wider flex items-center gap-2 ml-1">
                    <Globe size={16} className="text-blue-400" /> Deployment URL
                  </label>
                  <div className="relative group">
                    <input 
                      type="text"
                      style={{ colorScheme: 'dark' }}
                      className="w-full bg-black/40 border border-white/15 rounded-2xl px-5 py-4 text-sm md:text-base text-white focus:border-secondary outline-none font-sans transition-all placeholder:text-white/20 group-hover:border-white/30"
                      placeholder="https://project.vercel.app"
                      value={formData.deploymentUrl}
                      onChange={(e) => handleUrlChange('deploymentUrl', e.target.value)}
                      onBlur={() => handleBlur('deploymentUrl')}
                    />
                  </div>
                  <p className="text-xs text-white/40 ml-1">Optional // Required for Live Status Badge and in-app preview</p>
                </div>

                {/* DB Health Check */}
                <div className="space-y-2.5">
                  <label className="text-xs md:text-sm font-semibold uppercase text-white/80 tracking-wider flex items-center gap-2 ml-1">
                    <Database size={16} className="text-secondary" /> Health Check Endpoint
                  </label>
                  <div className="relative group">
                    <input 
                      type="text"
                      style={{ colorScheme: 'dark' }}
                      className="w-full bg-black/40 border border-white/15 rounded-2xl px-5 py-4 text-sm md:text-base text-white focus:border-secondary outline-none font-sans transition-all placeholder:text-white/20 group-hover:border-white/30"
                      placeholder="https://api.your-app.com/health"
                      value={formData.dbConnection}
                      onChange={(e) => handleUrlChange('dbConnection', e.target.value)}
                      onBlur={() => handleBlur('dbConnection')}
                    />
                  </div>
                  <p className="text-xs text-white/40 ml-1">Optional // Must return HTTP 200 for healthy status</p>
                </div>

                {/* Showcase Audit Toggle */}
                <div className="pt-4 border-t border-white/5 space-y-4">
                   <div className="flex items-center justify-between bg-white/[0.02] border border-white/10 p-5 rounded-2xl group hover:border-secondary/30 transition-all">
                      <div className="space-y-1">
                        <h4 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
                           <ShieldAlert size={16} className="text-secondary" /> Public Showcase Audit
                        </h4>
                        <p className="text-xs text-white/40 font-medium">Allow other teams to view your technical audit report</p>
                      </div>
                      <button
                        type="button"
                        onClick={handleToggleShowcase}
                        disabled={showcaseLoading}
                        className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none cursor-pointer ${showcaseEnabled ? 'bg-secondary' : 'bg-white/10'}`}
                      >
                        <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${showcaseEnabled ? 'translate-x-6' : 'translate-x-1'}`} />
                      </button>
                   </div>
                </div>

                <div className="pt-4 border-t border-white/5 space-y-4">
                  <button 
                    type="submit"
                    disabled={loading}
                    className="w-full bg-secondary hover:bg-[#5affb4] text-black font-bold uppercase tracking-wider text-sm py-4 rounded-2xl transition-all flex justify-center items-center gap-3 shadow-[0_0_30px_rgba(78,222,163,0.2)] active:scale-[0.98] disabled:bg-white/5 disabled:text-white/20 cursor-pointer"
                  >
                    {loading ? <Loader2 size={18} className="animate-spin" /> : success ? <CheckCircle2 size={18} /> : <Zap size={18} fill="currentColor" />}
                    {loading ? "Saving..." : success ? "Configuration Saved" : "Save Configuration"}
                  </button>

                  <button 
                    type="button"
                    onClick={() => setShowHelpModal(true)}
                    className="w-full py-2.5 flex items-center justify-center gap-2 text-xs font-semibold text-white/50 hover:text-secondary uppercase tracking-wider transition-all cursor-pointer group"
                  >
                    <HelpCircle size={15} className="group-hover:rotate-12 transition-transform" />
                    How to configure live webhooks?
                  </button>
                </div>
              </form>
            </motion.div>
          </div>

          {/* HELP / WEBHOOK GUIDE */}
          <div className="lg:col-span-2 space-y-6">
             <div className="glass-panel rim-light rounded-[2rem] p-7 space-y-5 border-secondary/20">
                <h3 className="text-sm font-bold uppercase tracking-wider text-secondary flex items-center gap-2">
                  <Terminal size={16} /> GitHub Webhook Setup
                </h3>
                <p className="text-xs text-white/60 leading-relaxed font-medium">
                  To stream commits into your dashboard, configure a GitHub Webhook:
                </p>
                
                <div className="space-y-4 pt-2">
                  <div className="space-y-1.5">
                    <p className="text-xs text-secondary font-bold uppercase tracking-wider">1. Payload URL</p>
                    <div className="bg-black/60 border border-white/10 p-3.5 rounded-xl font-mono text-xs text-white/90 break-all select-all cursor-pointer hover:bg-black/80 transition-all">
                      {appUrl}/api/webhooks/github
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <p className="text-xs text-secondary font-bold uppercase tracking-wider">2. Content Type</p>
                    <p className="text-xs text-white font-mono bg-black/40 px-3 py-2 rounded-lg border border-white/5">application/json</p>
                  </div>

                  <div className="space-y-1.5">
                    <p className="text-xs text-secondary font-bold uppercase tracking-wider">3. Events (Required)</p>
                    <p className="text-xs text-white/80">Select <span className="text-secondary font-semibold">individual events</span> and check <span className="text-secondary font-bold underline">Push</span> and <span className="text-secondary font-bold underline">Pull Request</span>.</p>
                  </div>
                </div>

                <div className="p-4 bg-secondary/10 border border-secondary/20 rounded-xl">
                  <p className="text-xs text-secondary leading-tight uppercase font-bold mb-1">
                    AI Tracking Requirements
                  </p>
                  <p className="text-xs text-white/70 leading-relaxed font-medium">
                    These events are the primary data source for automatic code evaluation and leaderboard updates.
                  </p>
                </div>
             </div>

             <div className="glass-panel rim-light rounded-[2rem] p-7 space-y-5 border-blue-500/20">
                <h3 className="text-sm font-bold uppercase tracking-wider text-blue-400 flex items-center gap-2">
                  <Database size={16} /> Database Webhook Setup
                </h3>
                <p className="text-xs text-white/60 leading-relaxed font-medium">
                  Visualize your database changes in real-time by enabling Supabase Webhooks.
                </p>
                
                <div className="space-y-4 pt-2">
                  <div className="space-y-1.5">
                    <p className="text-xs text-blue-400 font-bold uppercase tracking-wider">1. Payload URL</p>
                    <div className="bg-black/60 border border-white/10 p-3.5 rounded-xl font-mono text-xs text-white/90 break-all select-all cursor-pointer hover:bg-black/80 transition-all">
                      {appUrl}/api/webhooks/supabase
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <p className="text-xs text-blue-400 font-bold uppercase tracking-wider">2. HTTP Header</p>
                    <div className="bg-black/60 border border-white/10 p-3.5 rounded-xl font-mono text-xs text-white/90">
                      x-team-id: <span className="text-blue-400 font-bold">{readableId || "XXXXXX"}</span>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <p className="text-xs text-blue-400 font-bold uppercase tracking-wider">3. Events</p>
                    <p className="text-xs text-white/80">Enable <span className="text-blue-400 font-semibold">INSERT, UPDATE, DELETE</span> on your main tables.</p>
                  </div>
                </div>

                <div className="p-4 bg-white/5 border border-white/10 rounded-xl">
                  <p className="text-xs text-white/60 leading-tight font-medium">
                    Go to: <span className="text-white font-semibold">Database &gt; Webhooks &gt; Create Webhook</span> in your Supabase Dashboard.
                  </p>
                </div>
             </div>

             <div className="glass-panel rim-light rounded-[2rem] p-6 space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-white/70 flex items-center gap-2">
                  <ShieldAlert size={15} /> Security Notice
                </h3>
                <p className="text-xs text-white/50 leading-relaxed font-medium">
                  Integrations are per-team. Ensure you are using the correct repository. Only one repository can be linked per team.
                </p>
             </div>
          </div>
        </div>
      </div>

      {/* VERIFICATION MODAL */}
      <AnimatePresence>
        {showVerifyModal && (
          <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/95 backdrop-blur-sm p-6">
            <motion.div 
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 10 }}
              className="bg-zinc-950 border border-white/10 w-full max-w-[440px] rounded-2xl p-8 shadow-2xl relative flex flex-col gap-6"
            >
              <header className="space-y-2">
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 bg-emerald-400 rounded-full" />
                  <span className="text-xs font-bold text-white/50 uppercase tracking-wider font-mono">Sync Handshake</span>
                </div>
                <h2 className="text-3xl font-black text-white uppercase tracking-tight leading-none">Sync Verification</h2>
              </header>

              <div className="space-y-px bg-white/5 border border-white/10 rounded-xl overflow-hidden">
                <div className="bg-black/40 p-4 flex justify-between items-center">
                  <span className="text-xs font-semibold text-white/50 uppercase tracking-wider font-mono">Status</span>
                  {verifying ? (
                    <span className="text-xs font-bold text-white uppercase animate-pulse">Scanning...</span>
                  ) : syncCount && syncCount > 0 ? (
                    <span className="text-xs font-bold text-emerald-400 uppercase">Connected</span>
                  ) : (
                    <span className="text-xs font-bold text-white/50 uppercase">No Events Detected Yet</span>
                  )}
                </div>
                <div className="bg-black/40 p-4 flex justify-between items-center border-t border-white/5">
                  <span className="text-xs font-semibold text-white/50 uppercase tracking-wider font-mono">Ingested Events</span>
                  <span className="text-lg font-black text-white font-mono">{syncCount ?? 0}</span>
                </div>
              </div>

              {(!syncCount || syncCount === 0) && !verifying && (
                <div className="bg-white/5 border border-white/10 p-4 rounded-xl flex gap-3 items-start">
                  <Info size={18} className="text-white mt-0.5 shrink-0" />
                  <p className="text-xs text-white/60 leading-relaxed font-medium">
                    GitHub only streams <span className="text-white font-semibold underline decoration-white/20">future events</span>. Push a commit after setup to verify the connection.
                  </p>
                </div>
              )}

              <div className="flex flex-col gap-3">
                <button 
                  onClick={handleVerify}
                  disabled={verifying}
                  className="w-full bg-white text-black font-bold py-4 rounded-xl uppercase text-xs tracking-wider flex items-center justify-center gap-2 hover:bg-zinc-200 transition-all disabled:opacity-50 active:scale-95 cursor-pointer"
                >
                  {verifying ? <Loader2 className="animate-spin" size={16} /> : <Zap size={14} fill="currentColor" />}
                  {verifying ? "Verifying..." : "Re-Verify Connection"}
                </button>
                <button 
                  onClick={() => setShowVerifyModal(false)}
                  className="w-full bg-transparent border border-white/10 text-white/60 font-bold py-3.5 rounded-xl uppercase text-xs tracking-wider hover:bg-white/5 hover:text-white transition-all active:scale-95 cursor-pointer"
                >
                  Return to Dashboard
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* HELP MODAL */}
      <AnimatePresence>
        {showHelpModal && (
          <div className="fixed inset-0 z-[250] flex items-center justify-center bg-black/95 backdrop-blur-md p-6">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-zinc-950 border border-white/10 w-full max-w-[600px] rounded-[2rem] overflow-hidden shadow-2xl flex flex-col"
            >
              <header className="p-6 md:p-8 border-b border-white/5 bg-white/[0.02] flex justify-between items-center text-left">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 bg-secondary/10 rounded-xl text-secondary">
                    <HelpCircle size={22} />
                  </div>
                  <h2 className="text-2xl font-black text-white tracking-tight">Integration Guide</h2>
                </div>
                <button onClick={() => setShowHelpModal(false)} className="text-white/40 hover:text-white transition-colors cursor-pointer p-1">
                   <Zap size={20} className="rotate-45" />
                </button>
              </header>

              <div className="p-6 md:p-8 space-y-8 overflow-y-auto max-h-[70vh] custom-scrollbar text-left font-body">
                
                {/* SECTION: GITHUB */}
                <div className="space-y-4">
                  <div className="flex items-center gap-3">
                    <GitBranch size={18} className="text-secondary" />
                    <h3 className="text-sm font-bold text-white uppercase tracking-wider">Step 1: GitHub Webhook</h3>
                  </div>
                  
                  <div className="space-y-4 ml-1">
                    <div className="flex gap-4">
                      <div className="w-7 h-7 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-xs font-bold text-secondary shrink-0">1</div>
                      <p className="text-xs md:text-sm text-white/70 leading-relaxed">Open your repository on GitHub. Navigate to <span className="text-white font-semibold">Settings &gt; Webhooks &gt; Add Webhook</span>.</p>
                    </div>
                    <div className="flex gap-4">
                      <div className="w-7 h-7 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-xs font-bold text-secondary shrink-0">2</div>
                      <div className="space-y-2 flex-1">
                        <p className="text-xs md:text-sm text-white/70 leading-relaxed">Paste the <span className="text-secondary font-semibold">Payload URL</span> and set Content Type to <span className="text-white font-mono bg-black/40 px-2 py-0.5 rounded">application/json</span>.</p>
                        <div className="bg-black/60 border border-white/10 p-3 rounded-xl font-mono text-xs text-secondary break-all select-all">
                          {appUrl}/api/webhooks/github
                        </div>
                      </div>
                    </div>
                    <div className="flex gap-4">
                      <div className="w-7 h-7 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-xs font-bold text-secondary shrink-0">3</div>
                      <p className="text-xs md:text-sm text-white/70 leading-relaxed text-left">Select <span className="text-white underline">individual events</span> and check <span className="text-secondary font-bold underline">Push</span> and <span className="text-secondary font-bold underline">Pull Request</span>.</p>
                    </div>

                    <div className="p-4 bg-secondary/5 border border-secondary/10 rounded-xl flex gap-3 mt-3">
                      <Zap size={18} className="text-secondary shrink-0 mt-0.5" />
                      <div className="space-y-1">
                        <p className="text-xs font-bold text-secondary uppercase tracking-wider">Pro Tip: Automatic Task Completion</p>
                        <p className="text-xs text-white/60 leading-relaxed">
                          Including <span className="text-white font-mono">&quot;fixes #task-id&quot;</span> in your PR description will automatically move the task to <span className="text-white font-semibold">Review</span>.
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="h-px bg-white/5 w-full" />

                {/* SECTION: SUPABASE */}
                <div className="space-y-4">
                  <div className="flex items-center gap-3">
                    <Database size={18} className="text-blue-400" />
                    <h3 className="text-sm font-bold text-white uppercase tracking-wider">Step 2: Supabase Webhook</h3>
                  </div>
                  
                  <div className="space-y-4 ml-1">
                    <div className="flex gap-4">
                      <div className="w-7 h-7 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-xs font-bold text-blue-400 shrink-0">1</div>
                      <p className="text-xs md:text-sm text-white/70 leading-relaxed text-left">Go to <span className="text-white font-semibold">Database &gt; Webhooks</span> in your Supabase project dashboard.</p>
                    </div>

                    <div className="flex gap-4">
                      <div className="w-7 h-7 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-xs font-bold text-blue-400 shrink-0">2</div>
                      <div className="space-y-2 flex-1 text-left">
                        <p className="text-xs md:text-sm text-white/70 leading-relaxed">Add the <span className="text-blue-400 font-semibold">Payload URL</span> and both HTTP Headers:</p>
                        <div className="space-y-2">
                          <div className="bg-black/60 border border-white/10 p-3 rounded-xl font-mono text-xs text-blue-400 break-all select-all">
                            {appUrl}/api/webhooks/supabase
                          </div>
                          <div className="bg-black/60 border border-white/10 p-3 rounded-xl font-mono text-xs text-white/90 space-y-1">
                            <div>Header 1: <span className="text-blue-400 font-semibold">Content-Type</span> | application/json</div>
                            <div>Header 2: <span className="text-blue-400 font-semibold">x-team-id</span> | {readableId}</div>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="flex gap-4 text-left">
                      <div className="w-7 h-7 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-xs font-bold text-blue-400 shrink-0">3</div>
                      <p className="text-xs md:text-sm text-white/70 leading-relaxed">Select tables (e.g. &quot;users&quot;) and check <span className="text-white font-semibold">INSERT, UPDATE, DELETE</span>. Click Save.</p>
                    </div>
                  </div>

                  <div className="p-4 bg-blue-500/5 border border-blue-500/10 rounded-2xl flex gap-3">
                    <ShieldAlert size={18} className="text-blue-400 shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <p className="text-xs font-bold text-blue-400 uppercase tracking-wider">Troubleshooting Note</p>
                      <p className="text-xs text-white/50 leading-relaxed">
                        Webhooks do not work on localhost. Use your public deployed domain, and ensure the header name is exactly <span className="text-white font-mono">x-team-id</span>.
                      </p>
                    </div>
                  </div>
                </div>

              </div>

              <footer className="p-6 bg-white/[0.02] border-t border-white/5">
                <button 
                  onClick={() => setShowHelpModal(false)}
                  className="w-full bg-white text-black font-bold py-4 rounded-xl uppercase text-xs tracking-wider hover:bg-zinc-200 transition-all active:scale-95 cursor-pointer"
                >
                  Understood
                </button>
              </footer>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
