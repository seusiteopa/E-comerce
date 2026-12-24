"use client";
import { useState } from "react";
import BannerListItem from "@/components/admin/BannerListItem";
import { reorderBannersAction } from "@/actions/admin/reordenar";
type Banner = { id: string; title: string | null; image_url: string; link_url: string | null; position: string; active: boolean; media_type: string };
export default function BannerOrderList({ banners: initial }: { banners: Banner[] }) {
  const [banners, setBanners] = useState(initial);
  const [dragId, setDragId] = useState<string | null>(null);
  const [status, setStatus] = useState("");
  async function save(next: Banner[]) {
    setBanners(next); setStatus("Salvando ordem…");
    const r = await reorderBannersAction(next.map((b) => b.id));
    setStatus(r.success ? "Ordem salva — já vale na loja, sem apagar nem reupar nada." : "Não salvou. Tente de novo.");
  }
  function drop(targetId: string) {
    if (!dragId || dragId === targetId) return;
    const from = banners.findIndex((b) => b.id === dragId); const to = banners.findIndex((b) => b.id === targetId);
    const next = [...banners]; const [item] = next.splice(from, 1); next.splice(to, 0, item); setDragId(null); void save(next);
  }
  function move(id: string, dir: -1 | 1) {
    const i = banners.findIndex((b) => b.id === id); const j = i + dir;
    if (j < 0 || j >= banners.length) return;
    const next = [...banners]; [next[i], next[j]] = [next[j], next[i]]; void save(next);
  }
  if (!banners.length) return <p className="rounded-xl border border-dashed border-line p-8 text-center text-sm text-ink-soft">Nenhum banner cadastrado ainda.</p>;
  return <div className="flex flex-col gap-3">
    <p className="text-sm text-ink-soft">Arraste para reordenar a sequência dos banners (ou use ↑ ↓ no celular). Banner é só banner — não vira OG Image.</p>
    {banners.map((banner, index) => (
      <div key={banner.id} draggable onDragStart={() => setDragId(banner.id)} onDragEnd={() => setDragId(null)} onDragOver={(e) => e.preventDefault()} onDrop={() => drop(banner.id)} className={`cursor-grab ${dragId === banner.id ? "opacity-50" : ""}`}>
        <div className="mb-1 flex items-center gap-2 text-xs text-ink-soft"><span className="font-bold">#{index + 1}</span><span>⠿ arrastar</span>
          <button type="button" onClick={() => move(banner.id, -1)} disabled={index === 0} className="rounded border border-line px-2 py-1 disabled:opacity-40">↑</button>
          <button type="button" onClick={() => move(banner.id, 1)} disabled={index === banners.length - 1} className="rounded border border-line px-2 py-1 disabled:opacity-40">↓</button>
        </div>
        <BannerListItem banner={banner} />
      </div>))}
    {status && <p role="status" className="text-sm text-ink-soft">{status}</p>}
  </div>;
}
