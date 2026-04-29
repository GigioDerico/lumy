import { NextResponse } from "next/server";

import type { ImportDuplicateStrategy, ImportEntityType, ImportFileType } from "@/features/imports/types";
import { requireImportAdmin } from "@/features/imports/server/auth";
import { parseImportBuffer } from "@/features/imports/server/parse-file";
import { createValidatedImportSession } from "@/features/imports/server/validate-session";
import { createServiceRoleClient } from "@/lib/supabase/server";

const MAX_FILE_SIZE = 5 * 1024 * 1024;
const MAX_ROWS = 2000;
const duplicateStrategies: ImportDuplicateStrategy[] = ["block", "ignore", "update"];
const entityTypes: ImportEntityType[] = ["customers", "categories", "services", "packages"];

export async function POST(request: Request) {
  const auth = await requireImportAdmin();
  if (!auth.ok) return auth.response;

  const formData = await request.formData();
  const file = formData.get("file");
  const duplicateStrategy = String(formData.get("duplicateStrategy") ?? "block") as ImportDuplicateStrategy;
  const entityTypeValue = formData.get("entityType");
  const entityType = entityTypeValue ? String(entityTypeValue) as ImportEntityType : null;

  if (!(file instanceof File)) return NextResponse.json({ error: "file_required" }, { status: 400 });
  if (!duplicateStrategies.includes(duplicateStrategy)) return NextResponse.json({ error: "invalid_duplicate_strategy" }, { status: 400 });
  if (entityType && !entityTypes.includes(entityType)) return NextResponse.json({ error: "invalid_entity_type" }, { status: 400 });
  if (file.size > MAX_FILE_SIZE) return NextResponse.json({ error: "file_too_large" }, { status: 400 });

  const lowerName = file.name.toLowerCase();
  const fileType: ImportFileType = lowerName.endsWith(".csv") ? "csv" : "xlsx";
  if (fileType === "csv" && !entityType) return NextResponse.json({ error: "csv_entity_type_required" }, { status: 400 });
  if (!lowerName.endsWith(".csv") && !lowerName.endsWith(".xlsx")) return NextResponse.json({ error: "unsupported_file_type" }, { status: 400 });

  const buffer = Buffer.from(await file.arrayBuffer());
  const rawRows = await parseImportBuffer({ buffer, fileName: file.name, fileType, entityType });
  if (rawRows.length > MAX_ROWS) return NextResponse.json({ error: "too_many_rows" }, { status: 400 });

  const adminClient = createServiceRoleClient();
  const sessionId = await createValidatedImportSession({
    adminClient,
    salonId: auth.profile.salonId,
    userId: auth.profile.userId,
    fileName: file.name,
    fileType,
    entityType,
    duplicateStrategy,
    rawRows,
  });

  return NextResponse.json({ id: sessionId }, { status: 201 });
}
