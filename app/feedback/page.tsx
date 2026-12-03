"use client";

import { useState, useEffect } from "react";
import { CheckCircle2, Star, Send, Download, Sparkles, Shield, Cpu, Award, Radio, Trophy, ArrowLeft, Table, BarChart3, Eye, RefreshCw } from "lucide-react";
import Link from "next/link";

interface FeedbackSubmission {
  id: string;
  timestamp: string;
  name: string;
  role: string;
  experience: string;
  ratings: {
    aiAuditing: number;
    aiArchitect: number;
    portfolio: number;
    missionHub: number;
    leaderboard: number;
    overall: number;
  };
  comments: {
    aiAuditing: string;
    aiArchitect: string;
    portfolio: string;
    missionHub: string;
    leaderboard: string;
    unmetNeeds: string;
    general: string;
  };
}

export default function FeedbackPage() {
  const [viewMode, setViewMode] = useState<"form" | "responses">("form");
  const [submitted, setSubmitted] = useState(false);
  const [submissions, setSubmissions] = useState<FeedbackSubmission[]>([]);

  const [form, setForm] = useState({
    name: "",
    role: "Full-Stack Developer",
    experience: "1 - 2 hackathons",
    ratings: {
      aiAuditing: 5,
      aiArchitect: 5,
      portfolio: 5,
      missionHub: 5,
      leaderboard: 5,
      overall: 5,
    },
    comments: {
      aiAuditing: "",
      aiArchitect: "",
      portfolio: "",
      missionHub: "",
      leaderboard: "",
      unmetNeeds: "",
      general: "",
    }
  });

  const loadSubmissions = () => {
    try {
      const stored: FeedbackSubmission[] = JSON.parse(localStorage.getItem("hackflow_feedback_entries") || "[]");
      setSubmissions(stored);
    } catch (e) {}
  };

  useEffect(() => {
    loadSubmissions();
  }, [submitted, viewMode]);

  const handleRatingChange = (key: keyof typeof form.ratings, val: number) => {
    setForm(prev => ({
      ...prev,
      ratings: { ...prev.ratings, [key]: val }
    }));
  };

  const handleCommentChange = (key: keyof typeof form.comments, val: string) => {
    setForm(prev => ({
      ...prev,
      comments: { ...prev.comments, [key]: val }
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const entry: FeedbackSubmission = {
      id: "FB-" + Date.now().toString(36).toUpperCase(),
      timestamp: new Date().toISOString(),
      ...form
    };

    try {
      const stored: FeedbackSubmission[] = JSON.parse(localStorage.getItem("hackflow_feedback_entries") || "[]");
      stored.unshift(entry);
      localStorage.setItem("hackflow_feedback_entries", JSON.stringify(stored));
      setSubmissions(stored);
    } catch (e) {}

    setSubmitted(true);
  };

  const handleExportCSV = () => {
    try {
      const stored: FeedbackSubmission[] = JSON.parse(localStorage.getItem("hackflow_feedback_entries") || "[]");
      if (stored.length === 0) {
        alert("No submissions to export yet.");
        return;
      }

      const headers = [
        "Submission ID", "Timestamp", "Name", "Role", "Experience",
        "AI Auditing (1-5)", "AI Auditing Feedback",
        "AI Architect (1-5)", "AI Architect Feedback",
        "Portfolio (1-5)", "Portfolio Feedback",
        "Mission Hub (1-5)", "Mission Hub Feedback",
        "Leaderboard (1-5)", "Leaderboard Feedback",
        "Overall Rating (1-5)", "Unmet Needs", "General Comments"
      ];

      const csvRows = [
        headers.join(","),
        ...stored.map(s => [
          `"${s.id}"`,
          `"${s.timestamp}"`,
          `"${(s.name || "Anonymous").replace(/"/g, '""')}"`,
          `"${s.role}"`,
          `"${s.experience}"`,
          s.ratings.aiAuditing,
          `"${(s.comments.aiAuditing || "").replace(/"/g, '""')}"`,
          s.ratings.aiArchitect,
          `"${(s.comments.aiArchitect || "").replace(/"/g, '""')}"`,
          s.ratings.portfolio,
          `"${(s.comments.portfolio || "").replace(/"/g, '""')}"`,
          s.ratings.missionHub,
          `"${(s.comments.missionHub || "").replace(/"/g, '""')}"`,
          s.ratings.leaderboard,
          `"${(s.comments.leaderboard || "").replace(/"/g, '""')}"`,
          s.ratings.overall,
          `"${(s.comments.unmetNeeds || "").replace(/"/g, '""')}"`,
          `"${(s.comments.general || "").replace(/"/g, '""')}"`
        ].join(","))
      ];

      const blob = new Blob([csvRows.join("\n")], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.setAttribute("href", url);
      link.setAttribute("download", `hackflow_feedback_responses_${Date.now()}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (e: any) {
      alert("Export failed: " + e.message);
    }
  };

  const renderRatingButtons = (current: number, onChange: (val: number) => void) => {
    const labels = ["1 (Poor / Ineffective)", "2 (Below Avg)", "3 (Neutral)", "4 (Satisfied)", "5 (Game Changer)"];
    return (
      <div className="space-y-2">
        <div className="flex gap-2 sm:gap-3 flex-wrap">
          {[1, 2, 3, 4, 5].map((val) => {
            const isSelected = current === val;
            return (
              <button
                type="button"
                key={val}
                onClick={() => onChange(val)}
                className={`flex-1 min-w-[50px] py-3 rounded-xl border text-sm md:text-base font-bold transition-all cursor-pointer ${
                  isSelected
                    ? "bg-emerald-500 border-emerald-400 text-black shadow-[0_0_15px_rgba(16,185,129,0.3)] scale-[1.03]"
                    : "bg-white/5 border-white/10 text-white/70 hover:bg-white/10 hover:text-white"
                }`}
              >
                {val} ★
              </button>
            );
          })}
        </div>
        <div className="flex justify-between text-xs text-white/40 px-1">
          <span>1 = Unsatisfied</span>
          <span className="font-semibold text-emerald-400">{labels[current - 1]}</span>
          <span>5 = Highly Satisfied</span>
        </div>
      </div>
    );
  };

  // Calculate quick stats
  const averageOverall = submissions.length > 0 
    ? (submissions.reduce((acc, s) => acc + s.ratings.overall, 0) / submissions.length).toFixed(1)
    : "5.0";

  return (
    <div className="min-h-screen bg-[#050505] text-white py-12 px-4 sm:px-6 lg:px-8 selection:bg-emerald-500/30">
      <div className="max-w-4xl mx-auto space-y-8">
        
        {/* Top Bar Navigation */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-6">
          <Link href="/lab/dashboard/terminal" className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-white/50 hover:text-white transition-colors">
            <ArrowLeft size={14} /> Back to Participant Lab
          </Link>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setViewMode("form")}
              className={`px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition-all cursor-pointer ${
                viewMode === "form" 
                  ? "bg-emerald-500 text-black shadow-[0_0_15px_rgba(16,185,129,0.3)]" 
                  : "bg-white/5 text-white/60 hover:text-white hover:bg-white/10"
              }`}
            >
              Feedback Form
            </button>
            <button
              onClick={() => { setViewMode("responses"); loadSubmissions(); }}
              className={`px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition-all flex items-center gap-2 cursor-pointer ${
                viewMode === "responses" 
                  ? "bg-emerald-500 text-black shadow-[0_0_15px_rgba(16,185,129,0.3)]" 
                  : "bg-white/5 text-white/60 hover:text-white hover:bg-white/10"
              }`}
            >
              <Table size={14} /> Response Sheet ({submissions.length})
            </button>
            {submissions.length > 0 && (
              <button
                onClick={handleExportCSV}
                className="px-3.5 py-2 rounded-xl text-xs font-bold uppercase tracking-wider bg-white/10 hover:bg-white/15 text-white flex items-center gap-1.5 transition-all cursor-pointer"
                title="Download CSV for Google Sheets"
              >
                <Download size={14} /> CSV
              </button>
            )}
          </div>
        </div>

        {/* ========================================================================= */}
        {/* VIEW 1: RESPONSE SHEET (TABLE VIEW)                                       */}
        {/* ========================================================================= */}
        {viewMode === "responses" && (
          <div className="space-y-6">
            <div className="p-8 rounded-3xl bg-zinc-950 border border-white/10 space-y-4">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <h1 className="text-2xl md:text-3xl font-black text-white tracking-tight flex items-center gap-3">
                    <Table className="text-emerald-400" /> Live Response Sheet
                  </h1>
                  <p className="text-sm text-white/50 mt-1">
                    All feedback entries submitted through the form are recorded here in real time.
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/10 text-center min-w-[120px]">
                    <span className="text-xs uppercase text-white/40 block font-bold">Responses</span>
                    <span className="text-2xl font-black text-emerald-400">{submissions.length}</span>
                  </div>
                  <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/10 text-center min-w-[120px]">
                    <span className="text-xs uppercase text-white/40 block font-bold">Avg Rating</span>
                    <span className="text-2xl font-black text-white">{averageOverall} ★</span>
                  </div>
                </div>
              </div>
            </div>

            {submissions.length === 0 ? (
              <div className="p-12 text-center rounded-3xl bg-zinc-950 border border-white/10 space-y-4">
                <Table size={48} className="text-white/20 mx-auto" />
                <h3 className="text-lg font-bold text-white">No Responses Yet</h3>
                <p className="text-sm text-white/50 max-w-sm mx-auto">
                  Submit the feedback form to view responses here, or share the form link with participants.
                </p>
                <button
                  onClick={() => setViewMode("form")}
                  className="px-6 py-3 bg-emerald-500 text-black font-bold text-xs uppercase tracking-wider rounded-xl hover:bg-emerald-400 transition-all cursor-pointer"
                >
                  Fill Feedback Form
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto rounded-3xl border border-white/10 bg-zinc-950">
                <table className="w-full text-left text-sm text-white/80 border-collapse">
                  <thead className="bg-white/[0.03] text-xs uppercase tracking-wider text-white/50 border-b border-white/10">
                    <tr>
                      <th className="p-4 font-semibold">Timestamp</th>
                      <th className="p-4 font-semibold">Name & Role</th>
                      <th className="p-4 font-semibold text-center">AI Audit</th>
                      <th className="p-4 font-semibold text-center">AI Mentor</th>
                      <th className="p-4 font-semibold text-center">Portfolio</th>
                      <th className="p-4 font-semibold text-center">Hub</th>
                      <th className="p-4 font-semibold text-center">Leaderboard</th>
                      <th className="p-4 font-semibold text-center text-emerald-400">Overall</th>
                      <th className="p-4 font-semibold">Key Comments</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5 font-mono text-xs">
                    {submissions.map((s) => (
                      <tr key={s.id} className="hover:bg-white/[0.02] transition-colors">
                        <td className="p-4 whitespace-nowrap text-white/40">
                          {new Date(s.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </td>
                        <td className="p-4 whitespace-nowrap font-sans font-medium text-white">
                          <div>{s.name || "Anonymous"}</div>
                          <div className="text-xs text-white/40 font-normal">{s.role}</div>
                        </td>
                        <td className="p-4 text-center text-white font-bold">{s.ratings.aiAuditing}★</td>
                        <td className="p-4 text-center text-white font-bold">{s.ratings.aiArchitect}★</td>
                        <td className="p-4 text-center text-white font-bold">{s.ratings.portfolio}★</td>
                        <td className="p-4 text-center text-white font-bold">{s.ratings.missionHub}★</td>
                        <td className="p-4 text-center text-white font-bold">{s.ratings.leaderboard}★</td>
                        <td className="p-4 text-center text-emerald-400 font-black">{s.ratings.overall}★</td>
                        <td className="p-4 font-sans text-xs text-white/60 max-w-xs truncate">
                          {s.comments.general || s.comments.unmetNeeds || s.comments.aiAuditing || "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* ========================================================================= */}
        {/* VIEW 2: FEEDBACK FORM                                                     */}
        {/* ========================================================================= */}
        {viewMode === "form" && (
          <div className="space-y-8">
            <div className="p-8 rounded-3xl bg-gradient-to-b from-white/[0.04] to-transparent border border-white/10 space-y-3">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-bold uppercase tracking-wider">
                <Sparkles size={14} /> Design Thinking Validation
              </div>
              <h1 className="text-3xl md:text-4xl font-black text-white tracking-tight">
                Hack-Flow Experience & Solution Feedback
              </h1>
              <p className="text-sm md:text-base text-white/60 leading-relaxed">
                Rate our engineered solutions on a scale of 1 to 5 (1 = Very Dissatisfied, 5 = Highly Satisfied).
                All responses instantly stream into the live Response Sheet.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-8">
              
              {/* SECTION 1: PARTICIPANT BACKGROUND */}
              <div className="p-6 md:p-8 bg-zinc-950 border border-white/10 rounded-3xl space-y-6">
                <h2 className="text-lg font-bold text-white tracking-wide border-b border-white/10 pb-3">
                  Section 1: About You
                </h2>

                <div className="space-y-2">
                  <label className="text-xs md:text-sm font-semibold uppercase tracking-wider text-white/70 block">
                    Full Name (Optional)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Alex Rivera"
                    className="w-full bg-white/[0.04] border border-white/15 rounded-xl px-4 py-3.5 text-base text-white placeholder:text-white/20 focus:border-emerald-500 outline-none transition-all"
                    value={form.name}
                    onChange={e => setForm({...form, name: e.target.value})}
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-xs md:text-sm font-semibold uppercase tracking-wider text-white/70 block">
                    Your Primary Role in Hackathons
                  </label>
                  <select
                    className="w-full bg-zinc-900 border border-white/15 rounded-xl px-4 py-3.5 text-base text-white focus:border-emerald-500 outline-none transition-all cursor-pointer"
                    value={form.role}
                    onChange={e => setForm({...form, role: e.target.value})}
                  >
                    <option value="Backend / Systems Developer">Backend / Systems Developer</option>
                    <option value="Frontend / UI-UX Developer">Frontend / UI-UX Developer</option>
                    <option value="Full-Stack Developer">Full-Stack Developer</option>
                    <option value="AI / ML Engineer">AI / ML Engineer</option>
                    <option value="Product Designer / Manager">Product Designer / Manager</option>
                    <option value="Hackathon Organizer / Mentor">Hackathon Organizer / Mentor</option>
                  </select>
                </div>

                <div className="space-y-2">
                  <label className="text-xs md:text-sm font-semibold uppercase tracking-wider text-white/70 block">
                    How many hackathons have you participated in?
                  </label>
                  <select
                    className="w-full bg-zinc-900 border border-white/15 rounded-xl px-4 py-3.5 text-base text-white focus:border-emerald-500 outline-none transition-all cursor-pointer"
                    value={form.experience}
                    onChange={e => setForm({...form, experience: e.target.value})}
                  >
                    <option value="First time">First time (Beginner)</option>
                    <option value="1 - 2 hackathons">1 – 2 hackathons</option>
                    <option value="3 - 5 hackathons">3 – 5 hackathons</option>
                    <option value="6+ hackathons">6+ hackathons (Veteran)</option>
                  </select>
                </div>
              </div>

              {/* SECTION 2: THE 5 SOLUTIONS */}
              <div className="space-y-6">
                <h2 className="text-xl font-bold text-white tracking-wide px-2">
                  Section 2: Solution Evaluations (Rate 1 to 5)
                </h2>

                {/* Card 1: AI Code Auditing */}
                <div className="p-6 md:p-8 bg-zinc-950 border border-white/10 rounded-3xl space-y-5">
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2 text-emerald-400 text-xs font-bold uppercase tracking-wider">
                      <Shield size={16} /> Solution 1 of 5
                    </div>
                    <h3 className="text-xl font-bold text-white tracking-tight">
                      Autonomous AI Code Auditing vs. Rushed 2-Minute Pitches
                    </h3>
                    <p className="text-xs md:text-sm text-red-400 font-medium">
                      Problem: Judges spend only 2 minutes at your table, ignore complex backend logic, and give zero written feedback.
                    </p>
                    <p className="text-xs md:text-sm text-white/60 leading-relaxed">
                      Hack-Flow Solution: Continuous GitHub diff auditing across 4 objective dimensions (Alignment 25%, Execution 35%, Innovation 20%, Architecture 20%) with an automated written audit dossier for every single team.
                    </p>
                  </div>

                  <div className="space-y-3 pt-2 border-t border-white/5">
                    <label className="text-xs md:text-sm font-semibold uppercase tracking-wider text-white/80 block">
                      How satisfied are you with this approach? (1 to 5)
                    </label>
                    {renderRatingButtons(form.ratings.aiAuditing, val => handleRatingChange("aiAuditing", val))}
                  </div>

                  <div className="space-y-2 pt-2">
                    <label className="text-xs text-white/60 block">
                      Feedback Column (Optional):
                    </label>
                    <textarea
                      rows={2}
                      placeholder="What do you think about moving away from pitch-only judging? What concerns or suggestions do you have?"
                      className="w-full bg-white/[0.04] border border-white/15 rounded-xl p-3.5 text-sm text-white placeholder:text-white/20 focus:border-emerald-500 outline-none transition-all resize-none"
                      value={form.comments.aiAuditing}
                      onChange={e => handleCommentChange("aiAuditing", e.target.value)}
                    />
                  </div>
                </div>

                {/* Card 2: 24/7 AI Architect */}
                <div className="p-6 md:p-8 bg-zinc-950 border border-white/10 rounded-3xl space-y-5">
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2 text-emerald-400 text-xs font-bold uppercase tracking-wider">
                      <Cpu size={16} /> Solution 2 of 5
                    </div>
                    <h3 className="text-xl font-bold text-white tracking-tight">
                      Embedded 24/7 AI Hackathon Architect vs. 3 AM Mentor Bottleneck
                    </h3>
                    <p className="text-xs md:text-sm text-red-400 font-medium">
                      Problem: Waiting 2+ hours in a mentor queue at 3 AM for a database or configuration bug causes teams to abandon projects.
                    </p>
                    <p className="text-xs md:text-sm text-white/60 leading-relaxed">
                      Hack-Flow Solution: An in-app, context-aware AI mentor with live awareness of your project SRS, repo commits, and DB schema providing instant troubleshooting and architectural guidance.
                    </p>
                  </div>

                  <div className="space-y-3 pt-2 border-t border-white/5">
                    <label className="text-xs md:text-sm font-semibold uppercase tracking-wider text-white/80 block">
                      How satisfied are you with this approach? (1 to 5)
                    </label>
                    {renderRatingButtons(form.ratings.aiArchitect, val => handleRatingChange("aiArchitect", val))}
                  </div>

                  <div className="space-y-2 pt-2">
                    <label className="text-xs text-white/60 block">
                      Feedback Column (Optional):
                    </label>
                    <textarea
                      rows={2}
                      placeholder="Would an in-app AI co-pilot have rescued your project during late-night debugging?"
                      className="w-full bg-white/[0.04] border border-white/15 rounded-xl p-3.5 text-sm text-white placeholder:text-white/20 focus:border-emerald-500 outline-none transition-all resize-none"
                      value={form.comments.aiArchitect}
                      onChange={e => handleCommentChange("aiArchitect", e.target.value)}
                    />
                  </div>
                </div>

                {/* Card 3: Verifiable Portfolio */}
                <div className="p-6 md:p-8 bg-zinc-950 border border-white/10 rounded-3xl space-y-5">
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2 text-emerald-400 text-xs font-bold uppercase tracking-wider">
                      <Award size={16} /> Solution 3 of 5
                    </div>
                    <h3 className="text-xl font-bold text-white tracking-tight">
                      Verifiable Career Portfolio vs. Post-Event Repo Graveyard
                    </h3>
                    <p className="text-xs md:text-sm text-red-400 font-medium">
                      Problem: After the hackathon ends, projects sit rotting in GitHub repos with zero credibility or proof-of-work to show recruiters.
                    </p>
                    <p className="text-xs md:text-sm text-white/60 leading-relaxed">
                      Hack-Flow Solution: Automated export of an immutable, verified technical dossier featuring commit logs, live deployment links, and official AI audit scores for LinkedIn and resumes.
                    </p>
                  </div>

                  <div className="space-y-3 pt-2 border-t border-white/5">
                    <label className="text-xs md:text-sm font-semibold uppercase tracking-wider text-white/80 block">
                      How satisfied are you with this approach? (1 to 5)
                    </label>
                    {renderRatingButtons(form.ratings.portfolio, val => handleRatingChange("portfolio", val))}
                  </div>

                  <div className="space-y-2 pt-2">
                    <label className="text-xs text-white/60 block">
                      Feedback Column (Optional):
                    </label>
                    <textarea
                      rows={2}
                      placeholder="How valuable would this verified audit report be on your resume or job search?"
                      className="w-full bg-white/[0.04] border border-white/15 rounded-xl p-3.5 text-sm text-white placeholder:text-white/20 focus:border-emerald-500 outline-none transition-all resize-none"
                      value={form.comments.portfolio}
                      onChange={e => handleCommentChange("portfolio", e.target.value)}
                    />
                  </div>
                </div>

                {/* Card 4: Unified Mission Hub */}
                <div className="p-6 md:p-8 bg-zinc-950 border border-white/10 rounded-3xl space-y-5">
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2 text-emerald-400 text-xs font-bold uppercase tracking-wider">
                      <Radio size={16} /> Solution 4 of 5
                    </div>
                    <h3 className="text-xl font-bold text-white tracking-tight">
                      Unified Workspace Mission Hub vs. WhatsApp / Discord Noise
                    </h3>
                    <p className="text-xs md:text-sm text-red-400 font-medium">
                      Problem: Organizers change deadlines or announce critical updates in random muted Discord/WhatsApp channels, causing missed deadlines.
                    </p>
                    <p className="text-xs md:text-sm text-white/60 leading-relaxed">
                      Hack-Flow Solution: A single in-app mission hub with a synchronized real-time countdown timer and non-intrusive priority broadcast banners directly inside your coding lab.
                    </p>
                  </div>

                  <div className="space-y-3 pt-2 border-t border-white/5">
                    <label className="text-xs md:text-sm font-semibold uppercase tracking-wider text-white/80 block">
                      How satisfied are you with this approach? (1 to 5)
                    </label>
                    {renderRatingButtons(form.ratings.missionHub, val => handleRatingChange("missionHub", val))}
                  </div>

                  <div className="space-y-2 pt-2">
                    <label className="text-xs text-white/60 block">
                      Feedback Column (Optional):
                    </label>
                    <textarea
                      rows={2}
                      placeholder="Any thoughts on eliminating external WhatsApp/Discord groups?"
                      className="w-full bg-white/[0.04] border border-white/15 rounded-xl p-3.5 text-sm text-white placeholder:text-white/20 focus:border-emerald-500 outline-none transition-all resize-none"
                      value={form.comments.missionHub}
                      onChange={e => handleCommentChange("missionHub", e.target.value)}
                    />
                  </div>
                </div>

                {/* Card 5: Real-Time Leaderboard */}
                <div className="p-6 md:p-8 bg-zinc-950 border border-white/10 rounded-3xl space-y-5">
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2 text-emerald-400 text-xs font-bold uppercase tracking-wider">
                      <Trophy size={16} /> Solution 5 of 5
                    </div>
                    <h3 className="text-xl font-bold text-white tracking-tight">
                      Real-Time Dynamic Leaderboard vs. "Blind Sprint" Frustration
                    </h3>
                    <p className="text-xs md:text-sm text-red-400 font-medium">
                      Problem: Having zero idea of where your team stands during the event is demotivating and makes it impossible to know if you should pivot.
                    </p>
                    <p className="text-xs md:text-sm text-white/60 leading-relaxed">
                      Hack-Flow Solution: Live AI Progress Score tracking verified task completions, commit momentum, and milestone progress.
                    </p>
                  </div>

                  <div className="space-y-3 pt-2 border-t border-white/5">
                    <label className="text-xs md:text-sm font-semibold uppercase tracking-wider text-white/80 block">
                      How satisfied are you with this approach? (1 to 5)
                    </label>
                    {renderRatingButtons(form.ratings.leaderboard, val => handleRatingChange("leaderboard", val))}
                  </div>

                  <div className="space-y-2 pt-2">
                    <label className="text-xs text-white/60 block">
                      Feedback Column (Optional):
                    </label>
                    <textarea
                      rows={2}
                      placeholder="Does seeing dynamic progress push you to code more, or add pressure?"
                      className="w-full bg-white/[0.04] border border-white/15 rounded-xl p-3.5 text-sm text-white placeholder:text-white/20 focus:border-emerald-500 outline-none transition-all resize-none"
                      value={form.comments.leaderboard}
                      onChange={e => handleCommentChange("leaderboard", e.target.value)}
                    />
                  </div>
                </div>
              </div>

              {/* SECTION 3: OVERALL ASSESSMENT */}
              <div className="p-6 md:p-8 bg-zinc-950 border border-white/10 rounded-3xl space-y-6">
                <h2 className="text-lg font-bold text-white tracking-wide border-b border-white/10 pb-3">
                  Section 3: Overall Assessment & Future Ideas
                </h2>

                <div className="space-y-3">
                  <label className="text-xs md:text-sm font-semibold uppercase tracking-wider text-white/80 block">
                    Overall, how satisfied are you with Hack-Flow&apos;s human-centered approach? (1 to 5)
                  </label>
                  {renderRatingButtons(form.ratings.overall, val => handleRatingChange("overall", val))}
                </div>

                <div className="space-y-2">
                  <label className="text-xs md:text-sm font-semibold uppercase tracking-wider text-white/70 block">
                    What is the single biggest hackathon frustration we have NOT addressed yet?
                  </label>
                  <textarea
                    rows={2}
                    placeholder="e.g. Food shortages, venue Wi-Fi drops, power outlet fights, team matching..."
                    className="w-full bg-white/[0.04] border border-white/15 rounded-xl p-3.5 text-sm text-white placeholder:text-white/20 focus:border-emerald-500 outline-none transition-all resize-none"
                    value={form.comments.unmetNeeds}
                    onChange={e => handleCommentChange("unmetNeeds", e.target.value)}
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-xs md:text-sm font-semibold uppercase tracking-wider text-white/70 block">
                    Any additional suggestions, critique, or ideas for the Hack-Flow team:
                  </label>
                  <textarea
                    rows={3}
                    placeholder="Share your thoughts openly..."
                    className="w-full bg-white/[0.04] border border-white/15 rounded-xl p-3.5 text-sm text-white placeholder:text-white/20 focus:border-emerald-500 outline-none transition-all resize-none"
                    value={form.comments.general}
                    onChange={e => handleCommentChange("general", e.target.value)}
                  />
                </div>
              </div>

              {/* Submit */}
              <button
                type="submit"
                className="w-full py-5 bg-emerald-500 hover:bg-emerald-400 text-black font-black uppercase text-base tracking-wider rounded-2xl transition-all shadow-[0_0_30px_rgba(16,185,129,0.3)] active:scale-95 flex items-center justify-center gap-3 cursor-pointer"
              >
                <Send size={18} /> Submit Feedback
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
