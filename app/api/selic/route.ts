import { NextResponse } from "next/server";

export const runtime = "nodejs";

// Fetch SELIC historical data from Brazilian Central Bank API (SGS series 11).
// Example: https://api.bcb.gov.br/dados/serie/bcdata.sgs.11/dados?formato=json
export async function GET() {
  try {
    const url = "https://api.bcb.gov.br/dados/serie/bcdata.sgs.11/dados?formato=json";
    const res = await fetch(url, { next: { revalidate: 60 * 60 } });
    if (!res.ok) {
      return NextResponse.json({ ok: false, error: `Falha ao obter SELIC: ${res.status}` }, { status: 500 });
    }
    const data: { data: string; valor: string }[] = await res.json();
    // Convert to { date, value } and compute variation percentage month-over-month
    const series = data.map((d) => ({
      date: d.data, // dd/MM/yyyy
      value: Number(d.valor.replace(",", ".")),
    }));
    const variation = series.map((s, i) => {
      const prev = series[i - 1]?.value ?? s.value;
      const pct = prev ? ((s.value - prev) / prev) * 100 : 0;
      return { date: s.date, value: s.value, variation: pct };
    });
    return NextResponse.json({ ok: true, data: variation });
  } catch (err: any) {
    return NextResponse.json({ ok: false, error: err?.message ?? String(err) }, { status: 500 });
  }
}