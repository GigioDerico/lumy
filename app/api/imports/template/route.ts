import { NextResponse } from "next/server";

import { requireImportAdmin } from "@/features/imports/server/auth";
import { buildImportTemplateBuffer } from "@/features/imports/server/template";

export async function GET() {
  const auth = await requireImportAdmin();
  if (!auth.ok) return auth.response;

  const buffer = await buildImportTemplateBuffer();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return new NextResponse(buffer as any, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": 'attachment; filename="modelo-importacao-lumy.xlsx"',
    },
  });
}
