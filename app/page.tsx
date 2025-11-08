"use client";
import { useEffect, useMemo, useState } from "react";
import { ThemeToggle } from "@/components/theme-toggle";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Calendar } from "@/components/ui/calendar";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { useEmailStore } from "@/store/email";
import { formatCurrencyBRL } from "@/lib/utils";
import { LineChart, Line, ResponsiveContainer, XAxis, YAxis, Tooltip, Legend } from "recharts";

type ProductEntry = { name: string; unitPrice: number; date: string };
type Invoice = {
  file: string;
  fornecedor?: string;
  dataCompra?: string;
  dataVencimento?: string;
  valor?: number;
  produtos?: ProductEntry[];
};
type DataPayload = { invoices: Invoice[]; products: Record<string, ProductEntry[]>; lastAnalyzedAt: string | null };

export default function Home() {
  const { email, setEmail } = useEmailStore();
  const [openEmail, setOpenEmail] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [data, setData] = useState<DataPayload | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [selectedDate, setSelectedDate] = useState<Date | undefined>(undefined);
  const [selic, setSelic] = useState<{ date: string; value: number; variation: number }[]>([]);

  useEffect(() => {
    // Ensure SIA folder exists
    fetch("/api/setup").then(() => {
      // Load data
      refreshData();
      refreshSelic();
    });
  }, []);

  useEffect(() => {
    if (!email) setOpenEmail(true);
  }, [email]);

  const highlightDates = useMemo(() => {
    if (!data) return [] as Date[];
    const dates = data.invoices
      .map((inv) => (inv.dataVencimento ? new Date(inv.dataVencimento) : null))
      .filter(Boolean) as Date[];
    const unique = new Map(dates.map((d) => [d.toDateString(), d]));
    return Array.from(unique.values());
  }, [data]);

  async function refreshData() {
    const res = await fetch("/api/data");
    const js = await res.json();
    if (js.ok) setData(js.data as DataPayload);
  }

  async function refreshSelic() {
    const res = await fetch("/api/selic");
    const js = await res.json();
    if (js.ok) setSelic(js.data);
  }

  async function handleUpload(files: FileList | null) {
    if (!files || files.length === 0) return;
    setUploading(true);
    try {
      const form = new FormData();
      Array.from(files).forEach((f) => form.append("files", f));
      const res = await fetch("/api/upload", { method: "POST", body: form });
      const js = await res.json();
      if (!js.ok) {
        console.error(js.error);
        alert("Falha ao enviar arquivos");
      } else {
        await handleAnalyze();
      }
    } finally {
      setUploading(false);
    }
  }

  async function handleAnalyze() {
    setAnalyzing(true);
    try {
      const res = await fetch("/api/analyze");
      const js = await res.json();
      if (!js.ok) {
        console.error(js.error);
        alert("Falha ao analisar documentos");
      } else {
        setData(js.data as DataPayload);
      }
    } finally {
      setAnalyzing(false);
    }
  }

  const invoicesByDate = useMemo(() => {
    const map = new Map<string, Invoice[]>();
    (data?.invoices ?? []).forEach((inv) => {
      if (!inv.dataVencimento) return;
      const key = new Date(inv.dataVencimento).toDateString();
      const arr = map.get(key) ?? [];
      arr.push(inv);
      map.set(key, arr);
    });
    return map;
  }, [data]);

  function onDayClick(date?: Date) {
    if (!date) return;
    setSelectedDate(date);
    setDrawerOpen(true);
  }

  function simulateSendReport() {
    console.log("Simulando envio de relatório para:", email);
    alert(`Relatório simulado para ${email ?? "(sem email)"}`);
  }

  return (
    <div className="home-bg min-h-screen text-black dark:text-white">
      <header className="flex items-center justify-between p-4 border-b border-muted">
        <h1 className="text-xl font-semibold">Controle de Notas e Produtos</h1>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={simulateSendReport}>Enviar relatório</Button>
          <ThemeToggle />
        </div>
      </header>
      <main className="p-4 space-y-6 max-w-6xl mx-auto">
        <p className="text-sm">
          As notas fiscais devem ser armazenadas na pasta <strong>SIA/NotasFiscais</strong> no seu computador.
        </p>
        <div className="flex flex-col md:flex-row gap-6">
          <section className="flex-1 border rounded-lg p-4 border-muted">
            <h2 className="text-lg font-semibold mb-2">Calendário de vencimentos</h2>
            <Calendar
              highlightDates={highlightDates}
              onDayClick={(d) => onDayClick(d)}
            />
          </section>
          <section className="w-full md:w-80 border rounded-lg p-4 border-muted">
            <h2 className="text-lg font-semibold mb-2">Upload de documentos</h2>
            <Label htmlFor="files">PDFs, imagens ou XML</Label>
            <Input id="files" type="file" multiple onChange={(e) => handleUpload(e.target.files)} />
            <div className="mt-3 flex gap-2">
              <Button onClick={handleAnalyze} disabled={analyzing || uploading}>Re-analisar pasta</Button>
              <Button variant="outline" onClick={refreshData}>Recarregar dados</Button>
            </div>
          </section>
        </div>

        <section className="border rounded-lg p-4 border-muted">
          <h2 className="text-lg font-semibold mb-2">Relatório de vencimentos</h2>
          <Table>
            <THead>
              <TR>
                <TH>Fornecedor</TH>
                <TH>Data de vencimento</TH>
                <TH>Valor a pagar</TH>
              </TR>
            </THead>
            <TBody>
              {(data?.invoices ?? [])
                .filter((i) => i.dataVencimento)
                .sort((a, b) => new Date(a.dataVencimento!).getTime() - new Date(b.dataVencimento!).getTime())
                .map((i, idx) => (
                  <TR key={idx}>
                    <TD>{i.fornecedor ?? "-"}</TD>
                    <TD>{i.dataVencimento ? new Date(i.dataVencimento).toLocaleDateString("pt-BR") : "-"}</TD>
                    <TD>{typeof i.valor === "number" ? formatCurrencyBRL(i.valor) : "-"}</TD>
                  </TR>
                ))}
            </TBody>
          </Table>
        </section>

        <section className="border rounded-lg p-4 border-muted">
          <h2 className="text-lg font-semibold mb-2">Preços de produtos</h2>
          <div className="grid md:grid-cols-2 gap-6">
            {Object.entries(data?.products ?? {}).map(([name, entries]) => {
              const points = entries
                .map((e) => ({ date: new Date(e.date).toLocaleDateString("pt-BR"), price: e.unitPrice }))
                .sort((a, b) => new Date(a.date.split("/").reverse().join("-")).getTime() - new Date(b.date.split("/").reverse().join("-")).getTime());
              // Align SELIC by date string if possible (month granularity)
              const selicSeries = selic.map((s) => ({ date: s.date, selic: s.variation }));
              return (
                <div key={name} className="border rounded-lg p-3 border-muted">
                  <h3 className="font-medium mb-2">{name}</h3>
                  <ResponsiveContainer width="100%" height={280}>
                    <LineChart data={points}>
                      <XAxis dataKey="date" tick={{ fontSize: 12 }} />
                      <YAxis tick={{ fontSize: 12 }} />
                      <Tooltip />
                      <Legend />
                      <Line type="monotone" dataKey="price" stroke="#0ea5e9" name="Preço (R$)" />
                    </LineChart>
                  </ResponsiveContainer>
                  {/* Separate chart for SELIC variation for clarity */}
                  <ResponsiveContainer width="100%" height={200}>
                    <LineChart data={selicSeries}>
                      <XAxis dataKey="date" tick={{ fontSize: 12 }} />
                      <YAxis tick={{ fontSize: 12 }} />
                      <Tooltip />
                      <Legend />
                      <Line type="monotone" dataKey="selic" stroke="#f59e0b" name="SELIC var.%" />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              );
            })}
          </div>
        </section>
      </main>

      {/* Email dialog */}
      <Dialog open={openEmail}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Informe seu email</DialogTitle>
            <DialogDescription>
              Usaremos seu email para simular o envio de relatórios.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <Label htmlFor="email">Email</Label>
            <Input id="email" type="email" placeholder="voce@exemplo.com" onKeyDown={(e) => {
              if (e.key === "Enter") {
                const value = (e.target as HTMLInputElement).value;
                if (value) {
                  setEmail(value);
                  setOpenEmail(false);
                }
              }
            }} />
            <div className="flex gap-2">
              <Button onClick={() => {
                const el = document.getElementById("email") as HTMLInputElement | null;
                const value = el?.value;
                if (value) {
                  setEmail(value);
                  setOpenEmail(false);
                }
              }}>Salvar</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Drawer for selected date */}
      <Drawer open={drawerOpen}>
        <DrawerContent>
          <DrawerHeader>
            <DrawerTitle>Vencimentos {selectedDate ? selectedDate.toLocaleDateString("pt-BR") : ""}</DrawerTitle>
          </DrawerHeader>
          <div className="p-3 space-y-2">
            {(invoicesByDate.get(selectedDate ? selectedDate.toDateString() : "") ?? []).map((inv, idx) => (
              <div key={idx} className="border rounded p-2 border-muted">
                <div className="text-sm">Fornecedor: <strong>{inv.fornecedor ?? "-"}</strong></div>
                <div className="text-sm">Data da compra: {inv.dataCompra ? new Date(inv.dataCompra).toLocaleDateString("pt-BR") : "-"}</div>
                <div className="text-sm">Valor a pagar: {typeof inv.valor === "number" ? formatCurrencyBRL(inv.valor) : "-"}</div>
              </div>
            ))}
            <div className="mt-2">
              <Button variant="outline" onClick={() => setDrawerOpen(false)}>Fechar</Button>
            </div>
          </div>
        </DrawerContent>
      </Drawer>
    </div>
  );
}
