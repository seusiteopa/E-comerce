import { describe, expect, it } from "vitest";
import {
  buyerRedirectPath,
  canClaimGuestOrder,
  canDownloadFromOrder,
  hasSystemAccess,
  orderBelongsToStoreCustomer,
  type SystemAccessEvidence,
} from "./customer-access";

const noAccess: SystemAccessEvidence = {
  platformAccess: false,
  isPlatformAdmin: false,
  isStoreMember: false,
  hasServiceBrief: false,
  hasSubscription: false,
  isAgencyOwner: false,
  isAgencyClient: false,
};

describe("trava do sistema", () => {
  it("comprador puro não entra no sistema", () => {
    expect(hasSystemAccess(noAccess)).toBe(false);
  });

  it("cada papel de sistema libera, um de cada vez", () => {
    for (const key of Object.keys(noAccess) as (keyof SystemAccessEvidence)[]) {
      expect(hasSystemAccess({ ...noAccess, [key]: true })).toBe(true);
    }
  });

  it("comprador de uma loja volta para a conta daquela loja", () => {
    expect(buyerRedirectPath([{ slug: "pama-kakis", name: "Pama Kakis" }])).toBe(
      "/lojas/pama-kakis/minha-conta"
    );
  });

  it("comprador de várias lojas vai para a lista das lojas dele", () => {
    expect(
      buyerRedirectPath([
        { slug: "vecorion", name: "Loja Vecorion" },
        { slug: "pama-kakis", name: "Pama Kakis" },
      ])
    ).toBe("/minhas-lojas");
    expect(buyerRedirectPath([])).toBe("/minhas-lojas");
  });
});

const customerA = { id: "cust-a", store_id: "loja-a", profile_id: "pessoa-1" };
const customerB = { id: "cust-b", store_id: "loja-b", profile_id: "pessoa-1" };

describe("isolamento entre lojas", () => {
  it("pedido da loja A não pertence ao cadastro da loja B, mesmo sendo a mesma pessoa", () => {
    const order = { store_id: "loja-a", profile_id: "pessoa-1", store_customer_id: "cust-a", status: "pago" };
    expect(orderBelongsToStoreCustomer(order, customerA)).toBe(true);
    expect(orderBelongsToStoreCustomer(order, customerB)).toBe(false);
  });

  it("pedido vinculado a outro comprador da mesma loja não é meu", () => {
    const order = { store_id: "loja-a", profile_id: "pessoa-2", store_customer_id: "cust-outro", status: "pago" };
    expect(orderBelongsToStoreCustomer(order, customerA)).toBe(false);
  });

  it("legado sem store_customer_id só vale na loja do pedido e para o dono", () => {
    const legacy = { store_id: "loja-a", profile_id: "pessoa-1", store_customer_id: null, status: "pago" };
    expect(orderBelongsToStoreCustomer(legacy, customerA)).toBe(true);
    expect(orderBelongsToStoreCustomer(legacy, customerB)).toBe(false);
    expect(
      orderBelongsToStoreCustomer({ ...legacy, profile_id: "pessoa-2" }, customerA)
    ).toBe(false);
  });

  it("download só de pedido pago daquela loja", () => {
    const base = { store_id: "loja-a", profile_id: "pessoa-1", store_customer_id: "cust-a" };
    expect(canDownloadFromOrder({ ...base, status: "pago" }, customerA)).toBe(true);
    expect(canDownloadFromOrder({ ...base, status: "enviado" }, customerA)).toBe(true);
    expect(canDownloadFromOrder({ ...base, status: "aguardando_pagamento" }, customerA)).toBe(false);
    expect(canDownloadFromOrder({ ...base, status: "cancelado" }, customerA)).toBe(false);
    expect(canDownloadFromOrder({ ...base, status: "pago" }, customerB)).toBe(false);
  });
});

describe("resgate de pedido de visitante", () => {
  const now = new Date("2026-12-24T12:00:00Z");
  const guestOrder = { store_id: "loja-a", profile_id: null, store_customer_id: null };
  const validToken = { expiresAt: new Date("2027-01-23T12:00:00Z"), usedAt: null };

  it("token válido resgata pedido de visitante da mesma loja", () => {
    expect(canClaimGuestOrder(guestOrder, customerA, validToken, now)).toBe(true);
  });

  it("não resgata pedido de outra loja nem pedido já com dono", () => {
    expect(canClaimGuestOrder(guestOrder, customerB, validToken, now)).toBe(false);
    expect(
      canClaimGuestOrder({ ...guestOrder, profile_id: "pessoa-2" }, customerA, validToken, now)
    ).toBe(false);
    expect(
      canClaimGuestOrder({ ...guestOrder, store_customer_id: "cust-outro" }, customerA, validToken, now)
    ).toBe(false);
  });

  it("token expirado ou já usado não resgata", () => {
    expect(
      canClaimGuestOrder(guestOrder, customerA, { expiresAt: new Date("2026-12-01T00:00:00Z"), usedAt: null }, now)
    ).toBe(false);
    expect(
      canClaimGuestOrder(guestOrder, customerA, { ...validToken, usedAt: now }, now)
    ).toBe(false);
  });
});
