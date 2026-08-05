import { NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/database/server";
import { createAdminClient } from "@/lib/database/admin";
import { ingestProfile } from "@/lib/imports/ingest";
import { parseUploadPayload, detectSynthetic, UPLOAD_LIMITS } from "@/lib/validation";
import { sha256 } from "@/lib/checksum";
import { slugify } from "@/lib/slug";

export const runtime = "nodejs";

function nameFromFilename(filename: string): string {
  const base = filename.replace(/\.json$/i, "").replace(/[-_]+/g, " ").trim();
  if (!base) return "Uploaded Profile";
  return base.replace(/\b\w/g, (c) => c.toUpperCase());
}

export async function POST(req: Request) {
  const supabase = await createServerSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Not authenticated." }, { status: 401 });
  }

  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "No file provided." }, { status: 400 });
  }
  if (file.size > UPLOAD_LIMITS.maxBytes) {
    return NextResponse.json({ error: "File exceeds the size limit." }, { status: 413 });
  }

  const text = await file.text();
  const parsed = parseUploadPayload(text);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  const { isSynthetic } = detectSynthetic(parsed.records);
  const name = nameFromFilename(file.name);

  try {
    const db = createAdminClient();
    const result = await ingestProfile(db, {
      name,
      slug: slugify(name),
      records: parsed.records,
      checksum: sha256(text),
      filename: file.name,
      isSynthetic,
      uploadedBy: user.id,
      status: "public",
    });
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Import failed." },
      { status: 500 },
    );
  }
}
