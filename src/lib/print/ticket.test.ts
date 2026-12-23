import { describe, expect, it } from "vitest";
import { formatTicketLines, testTicketLines, toPlainText, type TicketOrder } from "./ticket-format";
import { encodeEscPos } from "./escpos";

const pedido: TicketOrder = {
  id: "abc12345-0000-4000-8000-000000000001",
  created_at: "2026-12-23T17:00:00Z",
  total: 85.5,
  customer_name: "Maria Silva",
  customer_phone: "5519991892801",
  channel: "online",
  shipping_address: {
    street: "Rua das Flores",
    number: "123",
    complement: "Casa 2",
    neighborhood: "Centro",
    city: "Indaiatuba",
    state: "SP",
    zip_code: "13330-000",
  },
  items: [
    { product_name_snapshot: "Pizza grande", unit_price_snapshot: 60, quantity: 1 },
    { product_name_snapshot: "Refrigerante 2L", unit_price_snapshot: 12.75, quantity: 2 },
  ],
  payment_method: "pix",
  payment_status: "paid",
};

describe("cupom térmico COZINHA + MOTOBOY", () => {
  it("duas vias com títulos claros, corte entre elas", () => {
    const texto = toPlainText(formatTicketLines(pedido, "Pizzaria Boa", "ambas"));
    expect(texto).toContain("*** COZINHA ***");
    expect(texto).toContain("*** MOTOBOY ***");
    expect(texto).toContain("corte aqui");
    expect(texto.indexOf("COZINHA")).toBeLessThan(texto.indexOf("MOTOBOY"));
  });

  it("via COZINHA tem itens com preço, total e pagamento", () => {
    const texto = toPlainText(formatTicketLines(pedido, "Pizzaria Boa", "cozinha"));
    expect(texto).toContain("1x Pizza grande");
    expect(texto).toContain("TOTAL  R$ 85,50");
    expect(texto).toContain("Pagamento: pix");
    expect(texto).not.toContain("MOTOBOY");
  });

  it("via MOTOBOY tem endereço, cliente, telefone, itens e já pago", () => {
    const texto = toPlainText(formatTicketLines(pedido, "Pizzaria Boa", "motoboy"));
    expect(texto).toContain("ENTREGAR EM:");
    expect(texto).toContain("Rua das Flores, 123");
    expect(texto).toContain("Centro - Indaiatuba/SP");
    expect(texto).toContain("Cliente: Maria Silva");
    expect(texto).toContain("Telefone: 5519991892801");
    expect(texto).toContain("2x Refrigerante 2L");
    expect(texto).toContain("Ja pago - nao cobrar");
    expect(texto).not.toContain("COZINHA");
  });

  it("sem pagamento confirmado, motoboy confere na entrega; balcão sem endereço", () => {
    const texto = toPlainText(
      formatTicketLines({ ...pedido, channel: "balcao", shipping_address: null, payment_status: "pending" }, "Pizzaria Boa", "motoboy")
    );
    expect(texto).toContain("Conferir pagamento na entrega");
    expect(texto).not.toContain("ENTREGAR EM:");
  });

  it("cupom de teste identifica o teste", () => {
    expect(toPlainText(testTicketLines("Pizzaria Boa"))).toContain("TESTE DE IMPRESSAO");
  });

  it("ESC/POS inicializa, imprime texto e corta", () => {
    const bytes = encodeEscPos(formatTicketLines(pedido, "Pizzaria Boa", "cozinha"));
    expect(bytes[0]).toBe(0x1b);
    expect(bytes[1]).toBe(0x40); // ESC @
    const texto = new TextDecoder().decode(bytes);
    expect(texto).toContain("COZINHA");
    expect(bytes.slice(-4)).toEqual(new Uint8Array([0x1d, 0x56, 0x42, 0x00])); // GS V corte
  });
});
