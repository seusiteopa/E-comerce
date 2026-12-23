/**
 * Formatação pura do cupom térmico (58 mm, 32 colunas) nas vias COZINHA e
 * MOTOBOY. Sem acesso a banco: quem busca o pedido é ticket.ts.
 */

const W = 32; // colunas de uma bobina de 58 mm

export interface Line {
  text: string;
  bold?: boolean;
  align?: "left" | "center" | "right";
}

/** Via do cupom/etiqueta: da loja, do entregador (motoqueiro) ou as duas. */
export type ViaImpressao = "cozinha" | "motoboy" | "ambas";

export interface TicketOrder {
  id: string;
  created_at: string;
  total: number;
  customer_name: string | null;
  customer_phone?: string | null;
  channel: string;
  status?: string | null;
  shipping_address?: Record<string, string | null> | null;
  items: { product_name_snapshot: string; unit_price_snapshot: number; quantity: number }[];
  payment_method?: string | null;
  payment_status?: string | null;
}

const plain = (t: unknown) =>
  String(t ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

const brl = (n: number) => n.toFixed(2).replace(".", ",");

function wrap(text: string, width: number): string[] {
  const out: string[] = [];
  let t = plain(text).trim();
  while (t.length > width) {
    let k = t.lastIndexOf(" ", width);
    if (k < 1) k = width;
    out.push(t.slice(0, k).trim());
    t = t.slice(k).trim();
  }
  out.push(t);
  return out;
}

const two = (left: string, right: string): Line => ({ text: plain(left).padEnd(Math.max(1, W - right.length)).slice(0, W - right.length) + right });

function enderecoLinhas(addr: Record<string, string | null> | null | undefined): string[] {
  if (!addr) return [];
  const rua = [addr.street, addr.number].filter(Boolean).join(", ");
  const comp = addr.complement ? ` - ${addr.complement}` : "";
  const bairroCidade = [addr.neighborhood, [addr.city, addr.state].filter(Boolean).join("/")].filter(Boolean).join(" - ");
  return [rua + comp, bairroCidade, addr.zip_code ? `CEP ${addr.zip_code}` : ""].filter((t) => t.trim().length > 0);
}

function cabecalho(order: TicketOrder, storeName: string, via: "cozinha" | "motoboy"): Line[] {
  const lines: Line[] = [];
  wrap(storeName, W).forEach((t) => lines.push({ text: t, bold: true, align: "center" }));
  lines.push({ text: via === "cozinha" ? "*** COZINHA ***" : "*** MOTOBOY ***", bold: true, align: "center" });
  lines.push({ text: `PEDIDO #${order.id.slice(0, 6).toUpperCase()}`, bold: true, align: "center" });
  lines.push({
    text: new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" }).format(new Date(order.created_at)),
    align: "center",
  });
  lines.push({ text: "-".repeat(W) });
  lines.push({ text: order.channel === "balcao" ? "BALCAO" : "ONLINE / ENTREGA", bold: true });
  if (order.customer_name) wrap(`Cliente: ${order.customer_name}`, W).forEach((t) => lines.push({ text: t }));
  if (order.customer_phone) lines.push({ text: `Telefone: ${order.customer_phone}` });
  return lines;
}

function itensLinhas(order: TicketOrder, comPreco: boolean): Line[] {
  const lines: Line[] = [{ text: "-".repeat(W) }];
  for (const item of order.items) {
    if (comPreco) {
      const price = brl(Number(item.unit_price_snapshot) * item.quantity);
      const parts = wrap(`${item.quantity}x ${item.product_name_snapshot}`, W - price.length - 1);
      lines.push(two(parts[0], price));
      parts.slice(1).forEach((t) => lines.push({ text: "   " + t }));
    } else {
      wrap(`${item.quantity}x ${item.product_name_snapshot}`, W).forEach((t) => lines.push({ text: t, bold: true }));
    }
  }
  lines.push({ text: "-".repeat(W) });
  return lines;
}

/**
 * Monta o cupom/etiqueta do pedido nas vias pedidas (função pura, testável):
 * via COZINHA (itens do pedido, total e pagamento — pode ir junto com o pedido)
 * e via MOTOBOY (endereço de entrega, pedido e dados do cliente)
 * (cliente, telefone, endereço de entrega, itens e valor a receber/conferir).
 */
export function formatTicketLines(order: TicketOrder, storeName: string, via: ViaImpressao = "ambas"): Line[] {
  const vias: ("cozinha" | "motoboy")[] = via === "ambas" ? ["cozinha", "motoboy"] : [via];
  const out: Line[] = [];
  vias.forEach((v, idx) => {
    if (idx > 0) out.push({ text: "- ".repeat(W / 2).trim(), align: "center" }, { text: "corte aqui", align: "center" }, { text: "- ".repeat(W / 2).trim(), align: "center" });
    out.push(...cabecalho(order, storeName, v));
    if (v === "motoboy") {
      const end = enderecoLinhas(order.shipping_address);
      if (end.length > 0) {
        out.push({ text: "ENTREGAR EM:", bold: true });
        end.forEach((t) => wrap(t, W).forEach((w) => out.push({ text: w, bold: true })));
      } else if (order.channel !== "balcao") {
        out.push({ text: "Endereco: conferir no painel" });
      }
    }
    out.push(...itensLinhas(order, v === "cozinha"));
    out.push({ text: `TOTAL  R$ ${brl(Number(order.total))}`, bold: true, align: "right" });
    if (order.payment_method) out.push({ text: `Pagamento: ${order.payment_method}` });
    if (v === "motoboy") {
      out.push({
        text: order.payment_status === "paid" || order.payment_status === "approved"
          ? "Ja pago - nao cobrar"
          : "Conferir pagamento na entrega",
        bold: true,
      });
    }
    out.push({ text: " " }, { text: " " });
  });
  return out;
}

/** Cupom de teste para configurar a impressora (não é um pedido real). */
export function testTicketLines(storeName: string): Line[] {
  return [
    ...wrap(storeName || "Vecorion", W).map((t) => ({ text: t, bold: true, align: "center" as const })),
    { text: "*** TESTE DE IMPRESSAO ***", bold: true, align: "center" },
    { text: "Impressora configurada!", align: "center" },
    {
      text: new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" }).format(new Date()),
      align: "center",
    },
    { text: "-".repeat(W) },
    { text: "Via COZINHA e via MOTOBOY" },
    { text: "saem assim, na hora." },
    { text: " " },
    { text: " " },
  ];
}


/** Formato do app Thermer (Bluetooth Print): lista de linhas de texto. */
export function toThermerJson(lines: Line[]) {
  return lines.map((l) => ({
    type: 0,
    content: l.text === "" ? " " : l.text,
    bold: l.bold ? 1 : 0,
    align: l.align === "center" ? 1 : l.align === "right" ? 2 : 0,
  }));
}

/** Texto puro com alinhamento por espaços — para o RawBT e para o navegador. */
export function toPlainText(lines: Line[]): string {
  return (
    lines
      .map((l) => {
        if (l.align === "center") return " ".repeat(Math.max(0, Math.floor((W - l.text.length) / 2))) + l.text;
        if (l.align === "right") return " ".repeat(Math.max(0, W - l.text.length)) + l.text;
        return l.text;
      })
      .join("\n") + "\n"
  );
}
