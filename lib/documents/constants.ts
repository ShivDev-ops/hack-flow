export const MAX_SRS_FILE_MB = 20;
export const MAX_SRS_FILE_BYTES = MAX_SRS_FILE_MB * 1024 * 1024;
export const ALLOWED_SRS_EXTENSIONS = ["pdf", "docx", "md", "txt"] as const;

export function getDocumentExtension(fileName: string): string {
  const parts = fileName.trim().split(".");
  return parts.length > 1 ? parts.pop()!.toLowerCase() : "";
}

export function validateSrsFileMeta(fileName: string, fileSize: number): string | null {
  const ext = getDocumentExtension(fileName);
  if (!ALLOWED_SRS_EXTENSIONS.includes(ext as (typeof ALLOWED_SRS_EXTENSIONS)[number])) {
    return `Unsupported file type ".${ext || "unknown"}". Please upload a PDF, DOCX, MD, or TXT file.`;
  }
  if (fileSize <= 0) {
    return "The selected document is empty.";
  }
  if (fileSize > MAX_SRS_FILE_BYTES) {
    return `File exceeds the ${MAX_SRS_FILE_MB} MB upload limit.`;
  }
  return null;
}
