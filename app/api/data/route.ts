import { NextResponse } from "next/server";
import { join } from "path";
import { promises as fs } from "fs";

export const runtime = "nodejs";

function getDataPath() {
  return join(process.cwd(), "SIA", "data.json");
}

export async function GET() {
  try {
    const path = getDataPath();
    const content = await fs.readFile(path, "utf-8");
    const data = JSON.parse(content || "{}");
    return NextResponse.json({ ok: true, data });
  } catch (err: any) {
    return NextResponse.json({ ok: false, error: err?.message ?? String(err) }, { status: 500 });
  }
}