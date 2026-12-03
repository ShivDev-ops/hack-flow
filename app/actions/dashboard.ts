"use server";

import { createAdminClient } from "@/lib/supabase/admin";
import { getServerSession } from "next-auth";
import { authOptions } from "@/app/api/auth/[...nextauth]/route";
import { reAuditTeamWork } from "@/app/actions/ai-tracker";
import {
  clampScore,
  computeWeightedTotalScore,
  normalizeJudgingResult,
} from "@/lib/judging/scoring";
import type { DNAMilestone, Event, JudgingResult, Task, Team } from "@/types/common";

export async function getOrganizerDashboardData() {
  const session = await getServerSession(authOptions);
  
  if (!session?.user?.id && !session?.user?.name) {
    return { success: false, error: "UNAUTHORIZED" };
  }

  try {
    const supabase = await createAdminClient();
    
    // 1. Resolve Profile using multiple identifiers for resilience
    const userId = session.user.id;
    const accessId = session.user.name;

    console.log(`[DASHBOARD_DATA] Fetching for User: ${userId} | AccessID: ${accessId}`);

    let profileQuery = supabase.from("hf_organizer_credentials").select("id, event_id, role, access_id");
    
    if (userId) {
        profileQuery = profileQuery.eq("id", userId);
    } else {
        profileQuery = profileQuery.eq("access_id", accessId);
    }

    const { data: profile, error: profileError } = await profileQuery.maybeSingle();

    if (profileError || !profile) {
        console.error("[DASHBOARD_DATA] Profile resolution failed:", profileError?.message);
        throw new Error("Could not retrieve organizer profile.");
    }

    const isAdmin = profile.role === 'SUPER_ADMIN';
    const activeEventId = profile.event_id;

    console.log(`[DASHBOARD_DATA] Profile Resolved: ${profile.access_id} | Role: ${profile.role} | Event: ${activeEventId}`);

    // 2. Fetch Events
    let eventQuery = supabase.from('hf_events').select('*').order('created_at', { ascending: false });
    if (!isAdmin) {
        if (!activeEventId) {
            console.log("[DASHBOARD_DATA] No event linked. Requesting initialization.");
            return { success: true, needsInitialization: true, events: [], participants: [] };
        }
        eventQuery = eventQuery.eq('id', activeEventId);
    }

    const { data: events, error: eventError } = await eventQuery;
    if (eventError) throw eventError;

    // 3. Fetch Participants
    let partQuery = supabase.from('hf_participants').select('id, event_id, team_name');
    if (!isAdmin && activeEventId) {
        partQuery = partQuery.eq('event_id', activeEventId);
    }

    const { data: participants, error: partError } = await partQuery;
    if (partError) throw partError;

    return {
      success: true,
      needsInitialization: false,
      events: events || [],
      participants: participants || [],
      role: profile.role,
      eventId: activeEventId
    };

  } catch (error: unknown) {
    const errorMessage =
      error instanceof Error
        ? error.message
        : typeof error === "object" && error !== null && "message" in error
          ? String((error as { message: unknown }).message)
          : "Failed to load dashboard data.";
    console.error("[DASHBOARD_DATA_ERROR]:", errorMessage);
    return { success: false, error: errorMessage };
  }
}

async function verifyOrganizerEventAccess(eventId: string) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id && !session?.user?.name) {
    return { authorized: false as const, error: "UNAUTHORIZED: Please log in again." };
  }

  const supabase = await createAdminClient();
  let profileQuery = supabase
    .from("hf_organizer_credentials")
    .select("id, event_id, role, is_active");

  if (session.user.id) {
    profileQuery = profileQuery.eq("id", session.user.id);
  } else if (session.user.name) {
    profileQuery = profileQuery.eq("access_id", session.user.name);
  }

  const { data: profile, error } = await profileQuery.maybeSingle();
  if (error || !profile) {
    return { authorized: false as const, error: "UNAUTHORIZED: Organizer profile not found." };
  }

  const isSuperAdmin = profile.role === "SUPER_ADMIN";
  if (!isSuperAdmin && (!profile.is_active || profile.event_id !== eventId)) {
    return { authorized: false as const, error: "FORBIDDEN: You do not have access to this event." };
  }

  return { authorized: true as const, supabase };
}

export async function getEventJudgingViewData(eventId: string) {
  try {
    const access = await verifyOrganizerEventAccess(eventId);
    if (!access.authorized) {
      return { success: false as const, error: access.error };
    }

    const { supabase } = access;
    const [eventRes, teamsRes, resultsRes, tasksRes] = await Promise.all([
      supabase.from("hf_events").select("*").eq("id", eventId).single(),
      supabase.from("hf_teams").select("*").eq("event_id", eventId).order("name", { ascending: true }),
      supabase.from("hf_judging_results").select("*").eq("event_id", eventId),
      supabase.from("hf_tasks").select("*").eq("event_id", eventId),
    ]);

    if (eventRes.error) {
      return { success: false as const, error: eventRes.error.message };
    }

    const teams = (teamsRes.data as Team[] | null) ?? [];
    const teamIds = teams.map((team) => team.id);

    const milestonesByTeam: Record<string, DNAMilestone[]> = {};
    if (teamIds.length > 0) {
      const { data: dnaRows } = await supabase
        .from("hf_project_dna")
        .select("*")
        .in("team_id", teamIds)
        .order("created_at", { ascending: true });

      for (const milestone of (dnaRows as DNAMilestone[] | null) ?? []) {
        if (!milestonesByTeam[milestone.team_id]) {
          milestonesByTeam[milestone.team_id] = [];
        }
        milestonesByTeam[milestone.team_id].push(milestone);
      }
    }

    const signedSrsUrls: Record<string, string> = {};
    const teamsWithSrs = teams.filter((team) => Boolean(team.srs_document_path));
    await Promise.all(
      teamsWithSrs.map(async (team) => {
        const srsPath = team.srs_document_path;
        if (!srsPath) return;
        const { data, error } = await supabase.storage
          .from("team_resources")
          .createSignedUrl(srsPath, 3600);
        if (!error && data?.signedUrl) {
          signedSrsUrls[team.id] = data.signedUrl;
        }
      })
    );

    const eventData = eventRes.data as Event;
    const judgingResults: Record<string, JudgingResult> = {};
    for (const row of (resultsRes.data as JudgingResult[] | null) ?? []) {
      judgingResults[row.team_id] = normalizeJudgingResult(row, eventData.judging_rubric);
    }

    const tasksByTeam: Record<string, Task[]> = {};
    for (const task of (tasksRes.data as Task[] | null) ?? []) {
      if (!tasksByTeam[task.team_id]) {
        tasksByTeam[task.team_id] = [];
      }
      tasksByTeam[task.team_id].push(task);
    }

    return {
      success: true as const,
      event: eventData,
      teams,
      judgingResults,
      tasksByTeam,
      milestonesByTeam,
      signedSrsUrls,
    };
  } catch (err: unknown) {
    const errorMessage = err instanceof Error ? err.message : "Failed to load judging data.";
    return { success: false as const, error: errorMessage };
  }
}

export async function saveTeamJudgingScore(input: {
  eventId: string;
  teamId: string;
  innovation: number;
  technicality: number;
  pitch: number;
  execution: number;
  notes: string;
}) {
  try {
    const access = await verifyOrganizerEventAccess(input.eventId);
    if (!access.authorized) {
      return { success: false as const, error: access.error };
    }

    const { supabase } = access;
    const [{ data: team }, { data: eventRow }] = await Promise.all([
      supabase
        .from("hf_teams")
        .select("id")
        .eq("id", input.teamId)
        .eq("event_id", input.eventId)
        .maybeSingle(),
      supabase
        .from("hf_events")
        .select("judging_rubric")
        .eq("id", input.eventId)
        .maybeSingle(),
    ]);

    if (!team) {
      return { success: false as const, error: "Team does not belong to this event." };
    }

    const innovation = clampScore(input.innovation);
    const technicality = clampScore(input.technicality);
    const pitch = clampScore(input.pitch);
    const execution = clampScore(input.execution);
    const rubric = (eventRow?.judging_rubric as Record<string, number> | null | undefined) ?? null;
    const total = computeWeightedTotalScore(
      {
        alignment: pitch,
        execution,
        innovation,
        technical: technicality,
      },
      rubric
    );

    const payload = {
      team_id: input.teamId,
      event_id: input.eventId,
      innovation_score: innovation,
      technical_score: technicality,
      alignment_score: pitch,
      execution_score: execution,
      total_score: total,
      ai_justification: input.notes,
    };

    const { data: existing } = await supabase
      .from("hf_judging_results")
      .select("id")
      .eq("team_id", input.teamId)
      .maybeSingle();

    const dbRes = existing
      ? await supabase
          .from("hf_judging_results")
          .update(payload)
          .eq("id", existing.id)
          .select()
          .single()
      : await supabase
          .from("hf_judging_results")
          .insert(payload)
          .select()
          .single();

    if (dbRes.error) {
      return { success: false as const, error: dbRes.error.message };
    }

    return {
      success: true as const,
      result: normalizeJudgingResult(dbRes.data as JudgingResult, rubric),
    };
  } catch (err: unknown) {
    const errorMessage = err instanceof Error ? err.message : "Failed to save score.";
    return { success: false as const, error: errorMessage };
  }
}

export async function runOrganizerTeamAudit(eventId: string, teamId: string) {
  try {
    const access = await verifyOrganizerEventAccess(eventId);
    if (!access.authorized) {
      return { success: false as const, error: access.error };
    }

    const { supabase } = access;
    const { data: team } = await supabase
      .from("hf_teams")
      .select("id")
      .eq("id", teamId)
      .eq("event_id", eventId)
      .maybeSingle();

    if (!team) {
      return { success: false as const, error: "Team does not belong to this event." };
    }

    return await reAuditTeamWork(teamId);
  } catch (err: unknown) {
    const errorMessage = err instanceof Error ? err.message : "Failed to run audit.";
    return { success: false as const, error: errorMessage };
  }
}
