export type Novidades = {
  novos: number;
  brief: { id: string; at: string; text: string } | null;
  store: { slug: string; at: string; text: string } | null;
};

export type Alerta = { key: string; text: string; href: string };

/** Compara o que o servidor mostra agora com o que já tínhamos visto e devolve só o que é novo. */
export function diffNovidades(prev: Novidades | null, next: Novidades): Alerta[] {
  if (!prev) return [];
  const out: Alerta[] = [];
  if (next.brief && (!prev.brief || next.brief.at > prev.brief.at)) {
    out.push({ key: `b-${next.brief.id}`, text: `Novo pedido: ${next.brief.text}`, href: `/plataforma/briefings/${next.brief.id}` });
  }
  if (next.store && (!prev.store || next.store.at > prev.store.at)) {
    out.push({ key: `s-${next.store.slug}`, text: next.store.text, href: `/plataforma/lojas/${next.store.slug}` });
  }
  return out;
}
