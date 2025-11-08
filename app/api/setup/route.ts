import { NextResponse } from "next/server";
import { join } from "path";
import { promises as fs } from "fs";

export const runtime = "nodejs";

function getSiaPath() {
  return join(process.cwd(), "SIA");
}

function getNotasPath() {
  return join(getSiaPath(), "NotasFiscais");
}

function getDataPath() {
  return join(getSiaPath(), "data.json");
}

export async function GET() {
  const sia = getSiaPath();
  const notas = getNotasPath();
  const dataJson = getDataPath();
  try {
    try {
      await fs.access(sia);
    } catch {
      await fs.mkdir(sia, { recursive: true });
    }

    try {
      await fs.access(notas);
    } catch {
      await fs.mkdir(notas, { recursive: true });
    }

    try {
      await fs.access(dataJson);
    } catch {
      await fs.writeFile(dataJson, JSON.stringify({ invoices: [], products: {}, lastAnalyzedAt: null }, null, 2));
    }

    return NextResponse.json({
      ok: true,
      sia,
      notas,
      message: "As notas fiscais devem ser armazenadas na pasta SIA/NotasFiscais no seu computador.",
    });
  } catch (err: any) {
    return NextResponse.json({ ok: false, error: err?.message ?? String(err) }, { status: 500 });
  }
}