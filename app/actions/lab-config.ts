"use server";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getLabSession } from "@/app/actions/lab-auth";
import { validateSrsFileMeta, getDocumentExtension } from "@/lib/documents/constants";
import { revalidatePath } from "next/cache";
import { synthesizeProjectDNA } from "./ai-tracker";
import type { DNAMilestone, JudgingResult, Team } from "@/types/common";

export interface UpdateMissionSpecsInput {
  teamId?: string;
  repoUrl: string;
  deploymentUrl: string;
  srsPath?: string;
  srsFileName?: string;
}

async function requireLeadSession() {
  const session = await getLabSession();
  if (!session?.teamId) {
    return { session: null, error: "No active team session found." };
  }
  if (session.role?.toUpperCase() !== "LEAD") {
    return { session: null, error: "Only the Team Leader can edit mission specifications." };
  }
  return { session, error: null };
}

async function fetchTeamSpecsSnapshot(
  supabaseAdmin: Awaited<ReturnType<typeof createAdminClient>>,
  teamId: string
): Promise<{
  team: (Team & { srs_document_path?: string | null }) | null;
  milestones: DNAMilestone[];
  audit: JudgingResult | null;
}> {
  const [teamRes, dnaRes, auditRes] = await Promise.all([
    supabaseAdmin.from("hf_teams").select("*").eq("id", teamId).maybeSingle(),
    supabaseAdmin
      .from("hf_project_dna")
      .select("*")
      .eq("team_id", teamId)
      .order("created_at", { ascending: true }),
    supabaseAdmin
      .from("hf_judging_results")
      .select("*")
      .eq("team_id", teamId)
      .maybeSingle(),
  ]);

  return {
    team: (teamRes.data as (Team & { srs_document_path?: string | null }) | null) ?? null,
    milestones: (dnaRes.data as DNAMilestone[] | null) ?? [],
    audit: (auditRes.data as JudgingResult | null) ?? null,
  };
}

export async function getMissionSpecsState() {
  try {
    const session = await getLabSession();
    if (!session?.teamId) {
      return { success: false, session: null, team: null, milestones: [], audit: null };
    }

    const supabaseAdmin = await createAdminClient();
    const snapshot = await fetchTeamSpecsSnapshot(supabaseAdmin, session.teamId);

    return {
      success: true,
      session,
      ...snapshot,
    };
  } catch (err: unknown) {
    const errorMessage = err instanceof Error ? err.message : "Failed to load mission specs.";
    return { success: false, error: errorMessage, session: null, team: null, milestones: [], audit: null };
  }
}

export async function createSrsUploadUrl(fileName: string, fileSize: number) {
  try {
    const { session, error: authError } = await requireLeadSession();
    if (!session) {
      return { success: false, error: authError };
    }

    const validationError = validateSrsFileMeta(fileName, fileSize);
    if (validationError) {
      return { success: false, error: validationError };
    }

    const ext = getDocumentExtension(fileName);
    const filePath = `public/srs-${session.teamId}-${Date.now()}.${ext}`;

    const supabaseAdmin = await createAdminClient();
    const { data, error } = await supabaseAdmin.storage
      .from("team_resources")
      .createSignedUploadUrl(filePath, { upsert: true });

    if (error || !data) {
      console.error("SIGNED_UPLOAD_URL_ERROR:", error);
      return {
        success: false,
        error: `Storage Error: ${error?.message || "Could not prepare document upload."}`,
      };
    }

    return { success: true, path: data.path, token: data.token };
  } catch (err: unknown) {
    const errorMessage = err instanceof Error ? err.message : "Failed to prepare upload.";
    return { success: false, error: errorMessage };
  }
}

export async function getTeamConfig(teamId: string) {
  const supabase = await createAdminClient();
  const { data, error } = await supabase
    .from("hf_teams")
    .select("repo_url, deployment_url, db_connection, readable_id, srs_document_path, showcase_audit")
    .eq("id", teamId)
    .single();
    
  if (error) return { success: false, error: error.message };
  return { success: true, config: data };
}

function normalizeUpdateInput(input: UpdateMissionSpecsInput | FormData): {
  teamId: string | undefined;
  repoUrl: string;
  deploymentUrl: string;
  srsPath: string | undefined;
  srsFileName: string | undefined;
  srsDocument: File | null;
} {
  if (input instanceof FormData) {
    const file = input.get("srsDocument");
    return {
      teamId: (input.get("teamId") as string | null) || undefined,
      repoUrl: ((input.get("repoUrl") as string | null) || "").trim(),
      deploymentUrl: ((input.get("deploymentUrl") as string | null) || "").trim(),
      srsPath: (input.get("srsPath") as string | null) || undefined,
      srsFileName: (input.get("srsFileName") as string | null) || undefined,
      srsDocument: file instanceof File ? file : null,
    };
  }

  return {
    teamId: input.teamId,
    repoUrl: (input.repoUrl || "").trim(),
    deploymentUrl: (input.deploymentUrl || "").trim(),
    srsPath: input.srsPath,
    srsFileName: input.srsFileName,
    srsDocument: null,
  };
}

export async function updateMissionSpecs(input: UpdateMissionSpecsInput | FormData) {
  let newlyUploadedPath: string | undefined;

  try {
    const { session, error: authError } = await requireLeadSession();
    if (!session) {
      return { success: false, error: authError };
    }

    const parsed = normalizeUpdateInput(input);
    if (parsed.teamId && parsed.teamId !== session.teamId) {
      return { success: false, error: "Team session mismatch." };
    }

    const teamId = session.teamId;
    const supabaseAdmin = await createAdminClient();

    let srsPath: string | undefined;
    let documentBuffer: Buffer | undefined;
    let documentName: string | undefined;

    if (parsed.srsPath) {
      const expectedPrefix = `public/srs-${teamId}-`;
      if (!parsed.srsPath.startsWith(expectedPrefix) || parsed.srsPath.includes("..")) {
        return { success: false, error: "Invalid SRS storage path for this team." };
      }

      const { data: downloaded, error: downloadError } = await supabaseAdmin.storage
        .from("team_resources")
        .download(parsed.srsPath);

      if (downloadError || !downloaded) {
        return {
          success: false,
          error: `Storage Error: ${downloadError?.message || "Uploaded SRS file could not be read."}`,
        };
      }

      srsPath = parsed.srsPath;
      newlyUploadedPath = parsed.srsPath;
      documentBuffer = Buffer.from(await downloaded.arrayBuffer());
      documentName = parsed.srsFileName || parsed.srsPath;
    } else if (parsed.srsDocument && parsed.srsDocument.size > 0) {
      const validationError = validateSrsFileMeta(parsed.srsDocument.name, parsed.srsDocument.size);
      if (validationError) {
        return { success: false, error: validationError };
      }

      const fileExt = getDocumentExtension(parsed.srsDocument.name);
      const filePath = `public/srs-${teamId}-${Date.now()}.${fileExt}`;

      const { error: uploadError } = await supabaseAdmin.storage
        .from("team_resources")
        .upload(filePath, parsed.srsDocument, { upsert: true });

      if (uploadError) {
        console.error("STORAGE_RLS_VIOLATION:", uploadError);
        return {
          success: false,
          error: `Storage Error: ${uploadError.message}. This is likely an RLS policy issue on the 'team_resources' bucket.`,
        };
      }

      srsPath = filePath;
      newlyUploadedPath = filePath;
      documentBuffer = Buffer.from(await parsed.srsDocument.arrayBuffer());
      documentName = parsed.srsDocument.name;
    }

    const updateData: {
      repo_url: string;
      deployment_url: string;
      srs_document_path?: string;
    } = {
      repo_url: parsed.repoUrl,
      deployment_url: parsed.deploymentUrl,
    };

    if (srsPath) {
      updateData.srs_document_path = srsPath;
    }

    const { error: dbError } = await supabaseAdmin
      .from("hf_teams")
      .update(updateData)
      .eq("id", teamId);

    if (dbError) {
      if (newlyUploadedPath) {
        await supabaseAdmin.storage.from("team_resources").remove([newlyUploadedPath]);
      }
      return { success: false, error: `Database Error: ${dbError.message}` };
    }

    let synthesisSuccess: boolean | undefined;
    let synthesisError: string | undefined;
    let milestonesCount: number | undefined;

    if (documentBuffer) {
      try {
        const aiRes = await synthesizeProjectDNA(teamId, documentBuffer, undefined, documentName);
        synthesisSuccess = aiRes.success;
        if (aiRes.success) {
          milestonesCount = aiRes.count;
          console.log(`[AI_TRACKER] Successfully synthesized ${aiRes.count} milestones for team ${teamId}`);
        } else {
          synthesisError = aiRes.error || "AI DNA synthesis failed.";
          console.warn(`[AI_TRACKER] Synthesis failed but file saved: ${synthesisError}`);
        }
      } catch (aiErr: unknown) {
        synthesisSuccess = false;
        synthesisError = aiErr instanceof Error ? aiErr.message : "AI DNA synthesis failed.";
        console.error("[AI_TRACKER_CRITICAL_FAIL]:", aiErr);
      }
    }

    const snapshot = await fetchTeamSpecsSnapshot(supabaseAdmin, teamId);

    return {
      success: true,
      path: srsPath,
      synthesisSuccess,
      synthesisError,
      milestonesCount,
      team: snapshot.team,
      milestones: snapshot.milestones,
    };
  } catch (err: unknown) {
    if (newlyUploadedPath) {
      try {
        const supabaseAdmin = await createAdminClient();
        await supabaseAdmin.storage.from("team_resources").remove([newlyUploadedPath]);
      } catch {
        // Best-effort cleanup
      }
    }
    const errorMessage = err instanceof Error ? err.message : "An unexpected server error occurred.";
    return { success: false, error: `A critical server error occurred: ${errorMessage}` };
  }
}

export async function updateTeamConfig(teamId: string, repoUrl: string, deploymentUrl?: string, dbConnection?: string) {
  const supabase = await createAdminClient();
  
  console.log(`[CONFIG_UPDATE] Team: ${teamId} | Repo: ${repoUrl} | Deployment: ${deploymentUrl}`);

  const { data, error } = await supabase
    .from("hf_teams")
    .update({ 
      repo_url: repoUrl,
      deployment_url: deploymentUrl,
      db_connection: dbConnection
    })
    .eq("id", teamId)
    .select();
    
  if (error) {
    console.error("[CONFIG_UPDATE_ERROR]:", error.message);
    return { success: false, error: error.message };
  }
  
  console.log("[CONFIG_UPDATE_SUCCESS]:", data);
  
  revalidatePath("/lab/dashboard/terminal");
  revalidatePath("/lab/config");
  return { success: true };
}

export async function verifyTeamSync(teamId: string) {
  const supabase = await createAdminClient();
  const { count, error } = await supabase
    .from("repository_commits")
    .select("*", { count: 'exact', head: true })
    .eq("team_id", teamId);
    
  if (error) return { success: false, error: error.message };
  return { success: true, count: count || 0 };
}

export async function getTeamAuditResults(teamId: string) {
    const supabase = await createAdminClient();
    const { data, error } = await supabase
        .from("hf_judging_results")
        .select("*")
        .eq("team_id", teamId)
        .maybeSingle();
    
    if (error) return { success: false, error: error.message };
    return { success: true, audit: data };
}

export async function triggerTeamReAudit(teamId: string) {
    console.log(`[ACTION] triggerTeamReAudit called for team: ${teamId}`);
    const { reAuditTeamWork } = await import("./ai-tracker");
    const res = await reAuditTeamWork(teamId);
    console.log(`[ACTION] reAuditTeamWork result:`, res.success ? "SUCCESS" : "FAILED", res.error || "");
    if (res.success) {
        revalidatePath("/lab/specs");
        revalidatePath("/lab/leaderboard");
    }
    return res;
}

export async function toggleShowcaseAudit(teamId: string, enabled: boolean) {
  const supabase = await createClient();
  const { error } = await supabase
    .from("hf_teams")
    .update({ showcase_audit: enabled })
    .eq("id", teamId);
    
  if (error) return { success: false, error: error.message };
  revalidatePath("/lab/leaderboard");
  revalidatePath("/lab/config");
  return { success: true };
}

export async function checkSystemHealth(deploymentUrl?: string | null, dbEndpoint?: string | null) {
  const results = {
    deployment: { status: "Offline", color: "bg-white/10", active: false, canIframe: true },
    database: { status: "Offline", color: "bg-white/10", active: false, latency: "---" }
  };

  if (deploymentUrl) {
    try {
      const start = Date.now();
      const res = await fetch(deploymentUrl, { method: 'HEAD', cache: 'no-store', signal: AbortSignal.timeout(5000) });
      if (res.ok) {
        let canIframe = true;
        const xFrame = res.headers.get('x-frame-options');
        const csp = res.headers.get('content-security-policy');
        
        if (xFrame && (xFrame.toUpperCase() === 'DENY' || xFrame.toUpperCase() === 'SAMEORIGIN')) {
            canIframe = false;
        }
        if (csp && csp.toLowerCase().includes('frame-ancestors')) {
            canIframe = false;
        }

        results.deployment = { status: "Active", color: "bg-blue-500", active: true, canIframe };
      }
    } catch (e) {
      console.warn(`[HEALTH_CHECK] Deployment failed: ${deploymentUrl}`, e);
    }
  }

  if (dbEndpoint) {
    try {
      const start = Date.now();
      const res = await fetch(dbEndpoint, { method: 'GET', cache: 'no-store', signal: AbortSignal.timeout(5000) });
      const end = Date.now();
      if (res.ok) {
        results.database = { 
          status: "Online", 
          color: "bg-emerald-500", 
          active: true, 
          latency: `${end - start}ms` 
        };
      }
    } catch (e) {
      console.warn(`[HEALTH_CHECK] DB Endpoint failed: ${dbEndpoint}`, e);
    }
  }

  return results;
}
