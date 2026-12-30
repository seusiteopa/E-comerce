"use client";

import { useEffect, useState, useTransition } from "react";
import Button from "@/components/ui/Button";
import { createStoreAction } from "@/actions/stores";

const inputClass = "mt-2 w-full rounded-xl border border-line bg-surface px-4 py-3 text-sm outline-none focus:border-navy";

function toSlug(value: string) {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
}

export default function CreateStoreForm({ rootDomain, referralCode, needsCpf = false, modo = "loja" }: { rootDomain: string | null; monthlyFee?: string | null; referralCode?: string; needsCpf?: boolean; modo?: "loja" | "restaurante" }) {
  const restaurante = modo === "restaurante";
  const [cpf, setCpf] = useState("");
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [storeType, setStoreType] = useState(restaurante ? "restaurante" : "loja");
  const [whatsapp, setWhatsapp] = useState("");
  const plan = "mensalidade" as const;
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<{ storeUrl: string; subscriptionFailed: boolean } | null>(null);
  const [isPending, startTransition] = useTransition();
  // O endereço do site só é conhecido no navegador; lê depois da primeira exibição para não divergir do servidor.
  const [origin, setOrigin] = useState("");
  useEffect(() => {
    queueMicrotask(() => setOrigin(window.location.origin));
  }, []);

  function handleSubmit() {
    setError(null);
    startTransition(async () => {
      const result = await createStoreAction({ name, slug, storeType, whatsapp, plan, referralCode: referralCode ?? "", cpf });
      if (!result.success) {
        setError(result.error);
        return;
      }
      if (result.data.authorizationUrl) {
        window.location.href = result.data.authorizationUrl; // leva ao banco para autorizar a mensalidade
        return;
      }
      setDone({ storeUrl: result.data.storeUrl, subscriptionFailed: result.data.subscriptionFailed });
    });
  }

  if (done) {
    return (
      <div className="mt-8 flex flex-col gap-3 text-sm text-ink">
        <p role="status" className="font-semibold">{restaurante ? "Restaurante criado!" : "Loja criada!"}</p>
        {done.subscriptionFailed && (
          <p>Não conseguimos registrar a assinatura agora. Sem problema: ela aparece em &quot;Minhas assinaturas&quot; na sua conta.</p>
        )}
        <p>
          {restaurante ? "Seu restaurante já está criado e o painel liberado para montar o cardápio." : "Sua loja já está criada e o painel liberado para montar."} Para ativar a assinatura, pague o 1º mês com
          90% OFF em &quot;Minhas assinaturas&quot; e autorize o Pix Automático no valor normal a partir do 2º mês.
          Depois conecte o seu Mercado Pago no painel para receber os pedidos.
        </p>
        <a href={done.storeUrl} className="font-semibold text-navy underline">Pagar o 1º mês com 90% OFF</a>
        <a href="/conta/lojas" className="font-semibold text-navy underline">{restaurante ? "Ver meus restaurantes e lojas" : "Ver minhas lojas"}</a>
      </div>
    );
  }

  return (
    <div className="mt-8 flex flex-col gap-4">
      {needsCpf && (
        <div className="flex flex-col gap-2">
          <label htmlFor="cpf" className="text-sm font-medium text-ink">CPF do titular da conta</label>
          <input id="cpf" value={cpf} onChange={(e) => setCpf(e.target.value)} inputMode="numeric" placeholder="000.000.000-00" className="rounded-xl border border-line bg-surface px-4 py-3 text-sm outline-none focus:border-navy" required />
          <p className="text-xs text-ink-soft">Pedimos o CPF uma vez, para liberar a criação. Ele fica salvo na sua conta.</p>
        </div>
      )}
      <div className="rounded-xl border border-line bg-paper p-4 text-sm text-ink">
        <p className="font-semibold">Antes de começar: sua conta no Mercado Pago</p>
        <p className="mt-2 text-ink-soft">
          Para receber os pedidos, você precisa de uma conta no Mercado Pago. Se você já tem uma, continue normalmente e conecte a conta depois, na tela de Pagamentos.
        </p>
        <p className="mt-2 text-ink-soft">
          Se ainda não tem, crie a conta gratuitamente no site do Mercado Pago, depois volte aqui e continue. O dinheiro cai direto na sua conta do Mercado Pago.
        </p>
      </div>
      <div>
        <label htmlFor="name" className="text-sm font-medium text-ink">{restaurante ? "Nome do restaurante ou lanchonete" : "Nome da loja"}</label>
        <input
          id="name"
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            if (!slugTouched) setSlug(toSlug(e.target.value));
          }}
          className={inputClass}
        />
      </div>
      <div>
        <label htmlFor="slug" className="text-sm font-medium text-ink">{restaurante ? "Endereço do cardápio" : "Endereço da loja"}</label>
        <input
          id="slug"
          value={slug}
          onChange={(e) => {
            setSlugTouched(true);
            setSlug(toSlug(e.target.value));
          }}
          className={inputClass}
        />
        <p className="mt-1 text-xs text-ink-soft">
          {restaurante ? "Seu cardápio ficará em:" : "Sua loja ficará em:"} <strong className="text-ink">{rootDomain ? `${slug || "sua-loja"}.${rootDomain}` : `${origin}/lojas/${slug || "sua-loja"}`}</strong>
        </p>
      </div>
      {!restaurante && (
        <div>
          <label htmlFor="storeType" className="text-sm font-medium text-ink">Tipo de loja</label>
          <select id="storeType" value={storeType} onChange={(e) => setStoreType(e.target.value)} className={inputClass}>
            <option value="loja">Produtos físicos</option>
            <option value="digital">Produtos virtuais (e-books e arquivos)</option>
            <option value="curso">Cursos (vídeos e aulas)</option>
          </select>
          <p className="mt-1 text-xs text-ink-soft">Tem restaurante ou lanchonete? É outro serviço: <a href="/criar-restaurante" className="font-semibold text-navy underline">criar sistema de restaurante</a>.</p>
        </div>
      )}
      <div>
        <label htmlFor="whatsapp" className="text-sm font-medium text-ink">{restaurante ? "WhatsApp do restaurante (com DDD, opcional)" : "WhatsApp da loja (com DDD, opcional)"}</label>
        <input id="whatsapp" value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} className={inputClass} placeholder="5519999999999" />
      </div>

      {error && <p role="alert" className="text-sm text-status-danger">{error}</p>}
      <Button type="button" onClick={handleSubmit} disabled={isPending || !name || !slug}>
        {isPending ? "Criando..." : restaurante ? "Criar meu restaurante" : "Criar loja"}
      </Button>
    </div>
  );
}
