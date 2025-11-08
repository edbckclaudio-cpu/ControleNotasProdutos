import { NextResponse } from "next/server";
import { join } from "path";
import { promises as fs } from "fs";

export const runtime = "nodejs";

function getNotasPath() {
  return join(process.cwd(), "SIA", "NotasFiscais");
}

export async function POST(req: Request) {
  try {
    const formData = await req.formData();
    const files = formData.getAll("files");
    if (!files || files.length === 0) {
      return NextResponse.json({ ok: false, error: "Nenhum arquivo enviado." }, { status: 400 });
    }
    const target = getNotasPath();
    await fs.mkdir(target, { recursive: true });

    const saved: string[] = [];
    for (const f of files) {
      if (!(f instanceof File)) continue;
      const arrayBuffer = await f.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);
      const safeName = f.name.replace(/[^a-zA-Z0-9_.-]/g, "_");
      const filePath = join(target, safeName);
      await fs.writeFile(filePath, buffer);
      saved.push(filePath);
    }

    return NextResponse.json({ ok: true, saved });
  } catch (err: any) {
    return NextResponse.json({ ok: false, error: err?.message ?? String(err) }, { status: 500 });
  }
}