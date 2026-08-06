import { NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/database/server";
import { createAdminClient } from "@/lib/database/admin";
import { ingestProfile } from "@/lib/imports/ingest";
import { parseUploadPayload, detectSynthetic, UPLOAD_LIMITS } from "@/lib/validation";
import { sha256 } from "@/lib/checksum";
import type { SupabaseClient } from "@supabase/supabase-js";

export const runtime = "nodejs";

// Tolerates the older "kalagunaya-profile-N" slugs alongside "profile-N".
const NUMBERED_SLUG = /^(?:kalagunaya-)?profile-(\d+)$/;

/* Profiles are numbered by the platform, never named from the uploaded
   filename, so every profile reads the same in the public list. */
async function nextProfileIdentity(db: SupabaseClient) {
  const { data } = await db.from("weather_profiles").select("slug");

  let highest = 0;
  for (const row of data ?? []) {
    const match = NUMBERED_SLUG.exec(row.slug as string);
    if (match) highest = Math.max(highest, Number(match[1]));
  }

  const n = highest + 1;
  return { name: `Profile ${n}`, slug: `profile-${n}` };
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

  try {
    const db = createAdminClient();
    const identity = await nextProfileIdentity(db);
    const result = await ingestProfile(db, {
      name: identity.name,
      slug: identity.slug,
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
