import { NextResponse } from "next/server";
import { join, extname } from "path";
import { promises as fs } from "fs";
// Lazy-load pdf-parse to avoid module evaluation issues during build
// Turbopack may attempt to evaluate the route module at build time; deferring
// the import keeps heavy/native modules out of the initial evaluation.
import { parseStringPromise } from "xml2js";

export const runtime = "nodejs";

type ProductEntry = {
  name: string;
  unitPrice: number;
  date: string; // ISO date
};

type Invoice = {
  file: string;
  fornecedor?: string;
  dataCompra?: string; // ISO
  dataVencimento?: string; // ISO
  valor?: number;
  produtos?: ProductEntry[];
};

function getNotasPath() {
  return join(process.cwd(), "SIA", "NotasFiscais");
}
function getDataPath() {
  return join(process.cwd(), "SIA", "data.json");
}

async function parsePDF(filePath: string): Promise<Partial<Invoice>> {
  try {
    const mod: any = await import("pdf-parse");
    const pdfParse: (data: Buffer) => Promise<{ text: string }> = (mod?.default ?? mod) as any;
    const data = await fs.readFile(filePath);
    const parsed = await pdfParse(data);
    const text = parsed.text;
    // Very naive parsing for demo purposes
    const fornecedorMatch = text.match(/Fornecedor[:\s]+(.+)/i);
    const valorMatch = text.match(/Valor[:\s]+([\d.,]+)/i);
    const compraMatch = text.match(/Data\s*da\s*compra[:\s]+(\d{2}\/\d{2}\/\d{4})/i);
    const vencMatch = text.match(/Vencimento[:\s]+(\d{2}\/\d{2}\/\d{4})/i);

    const toISO = (brDate?: string) => {
      if (!brDate) return undefined;
      const [d, m, y] = brDate.split("/");
      return new Date(Number(y), Number(m) - 1, Number(d)).toISOString();
    };

    return {
      fornecedor: fornecedorMatch?.[1]?.trim(),
      valor: valorMatch ? Number(valorMatch[1].replace(/\./g, "").replace(/,/, ".")) : undefined,
      dataCompra: toISO(compraMatch?.[1]),
      dataVencimento: toISO(vencMatch?.[1]),
    };
  } catch (e) {
    return {};
  }
}

async function parseXML(filePath: string): Promise<Partial<Invoice>> {
  try {
    const xml = await fs.readFile(filePath, "utf-8");
    const json = await parseStringPromise(xml, { explicitArray: false });
    // Attempt Brazilian NF-e common fields
    const ide = json?.nfeProc?.NFe?.infNFe?.ide;
    const emit = json?.nfeProc?.NFe?.infNFe?.emit; // fornecedor
    const total = json?.nfeProc?.NFe?.infNFe?.total?.ICMSTot?.vNF;
    const prodList = json?.nfeProc?.NFe?.infNFe?.det;

    const compraISO = ide?.dhEmi || ide?.dEmi ? new Date(ide.dhEmi || ide.dEmi).toISOString() : undefined;
    const vencISO = json?.nfeProc?.NFe?.infNFe?.cobr?.dup?.dVenc ? new Date(json.nfeProc.NFe.infNFe.cobr.dup.dVenc).toISOString() : undefined;

    const produtos: ProductEntry[] = [];
    const dets = Array.isArray(prodList) ? prodList : prodList ? [prodList] : [];
    for (const det of dets) {
      const n = det?.prod?.xProd;
      const v = det?.prod?.vUnCom ? Number(det.prod.vUnCom) : undefined;
      if (n && typeof v === "number") {
        produtos.push({ name: n, unitPrice: v, date: compraISO ?? new Date().toISOString() });
      }
    }

    return {
      fornecedor: emit?.xNome,
      valor: total ? Number(total) : undefined,
      dataCompra: compraISO,
      dataVencimento: vencISO,
      produtos,
    };
  } catch (e) {
    return {};
  }
}

export async function GET() {
  const notasDir = getNotasPath();
  const dataPath = getDataPath();
  try {
    await fs.mkdir(notasDir, { recursive: true });
    const files = await fs.readdir(notasDir);
    const invoices: Invoice[] = [];

    for (const name of files) {
      const full = join(notasDir, name);
      const ext = extname(name).toLowerCase();
      const base: Invoice = { file: full };
      let parsed: Partial<Invoice> = {};
      if (ext === ".pdf") {
        parsed = await parsePDF(full);
      } else if (ext === ".xml") {
        parsed = await parseXML(full);
      } else {
        // Unsupported: images, etc.
        parsed = {};
      }
      invoices.push({ ...base, ...parsed });
    }

    const products: Record<string, ProductEntry[]> = {};
    for (const inv of invoices) {
      for (const p of inv.produtos ?? []) {
        products[p.name] = products[p.name] ?? [];
        products[p.name].push(p);
      }
    }

    const payload = { invoices, products, lastAnalyzedAt: new Date().toISOString() };
    await fs.writeFile(dataPath, JSON.stringify(payload, null, 2));

    return NextResponse.json({ ok: true, count: invoices.length, data: payload });
  } catch (err: any) {
    return NextResponse.json({ ok: false, error: err?.message ?? String(err) }, { status: 500 });
  }
}