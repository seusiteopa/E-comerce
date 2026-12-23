"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useCart } from "@/lib/cart-context";
import { registerCheckoutLeadAction } from "@/actions/checkout";
import CheckoutStepper from "@/components/checkout/CheckoutStepper";
import IdentificationStep, { type GuestData } from "@/components/checkout/IdentificationStep";
import AddressStep, { type GuestAddress } from "@/components/checkout/AddressStep";
import ShippingStep from "@/components/checkout/ShippingStep";
import PaymentStep from "@/components/checkout/PaymentStep";
import CartSummary from "@/components/carrinho/CartSummary";
import CouponField from "@/components/carrinho/CouponField";

type Step = "identificacao" | "endereco" | "frete" | "pagamento";

/**
 * Checkout sem login de verdade: visitante compra e-book e físico só com os
 * dados de entrega; quem já está logado pula a identificação. Carrinho vazio
 * não abre checkout — volta para a loja com aviso.
 */
export default function CheckoutFlow({
  loggedIn = false,
  storeHomeHref = "/",
  physicalFreeShipping = false,
}: {
  loggedIn?: boolean;
  storeHomeHref?: string;
  /** Loja da plataforma: físico é eletrônico com frete grátis embutido. */
  physicalFreeShipping?: boolean;
}) {
  const router = useRouter();
  const { items, subtotal, coupon, restored } = useCart();
  const hasPhysicalItem = useMemo(() => items.some((i) => i.type === "fisico"), [items]);
  const allPhysicalFreeShipping = useMemo(
    () =>
      hasPhysicalItem &&
      items.filter((i) => i.type === "fisico").every((i) => i.freeShipping === true || physicalFreeShipping),
    [items, hasPhysicalItem, physicalFreeShipping]
  );

  const [step, setStep] = useState<Step>("identificacao");
  const [guest, setGuest] = useState<GuestData | undefined>();
  const [guestAddress, setGuestAddress] = useState<GuestAddress | undefined>();
  const [addressId, setAddressId] = useState<string | undefined>();
  const [shippingPrice, setShippingPrice] = useState<number | null>(null);
  const [shippingMethod, setShippingMethod] = useState<string | undefined>();
  const [orderPlaced, setOrderPlaced] = useState(false);

  // Carrinho vazio (depois de restaurar o salvo): volta para a loja com aviso.
  useEffect(() => {
    if (!restored || orderPlaced || items.length > 0) return;
    const separator = storeHomeHref.includes("?") ? "&" : "?";
    router.replace(`${storeHomeHref}${separator}carrinho=vazio`);
  }, [restored, orderPlaced, items.length, router, storeHomeHref]);

  // Quem já está logado não precisa se identificar de novo.
  const autoAdvanced = useRef(false);
  useEffect(() => {
    if (!loggedIn || autoAdvanced.current || step !== "identificacao" || items.length === 0) return;
    autoAdvanced.current = true;
    setStep(hasPhysicalItem ? "endereco" : "pagamento");
  }, [loggedIn, step, items.length, hasPhysicalItem]);

  // Quem chega ao pagamento: guarda o carrinho para o lembrete de 1 hora, se não concluir.
  useEffect(() => {
    if (step !== "pagamento" || items.length === 0) return;
    void registerCheckoutLeadAction({
      email: guest?.email,
      items: items.map((i) => ({ name: i.name, quantity: i.quantity, unitPrice: i.unitPrice })),
    });
  }, [step, items, guest]);

  const stepNumber = { identificacao: 1, endereco: 2, frete: 3, pagamento: 4 }[step];
  const afterAddress: Step = allPhysicalFreeShipping ? "pagamento" : "frete";

  if (restored && items.length === 0 && !orderPlaced) {
    return (
      <p role="status" className="text-sm text-ink-soft">
        Seu carrinho está vazio. Voltando para a loja...
      </p>
    );
  }

  return (
    <div className="grid min-w-0 gap-8 lg:grid-cols-[1fr_360px]">
      <div className="flex flex-col gap-6">
        <CheckoutStepper currentStep={stepNumber} />

        {step === "identificacao" && (
          <IdentificationStep
            hasPhysicalItem={hasPhysicalItem}
            onContinue={(guestData) => {
              setGuest(guestData);
              setStep(hasPhysicalItem ? "endereco" : "pagamento");
            }}
          />
        )}

        {step === "endereco" && (
          <AddressStep
            guest={Boolean(guest)}
            freeShipping={allPhysicalFreeShipping}
            onContinue={(result) => {
              setAddressId(result.addressId);
              setGuestAddress(result.guestAddress);
              if (typeof window !== "undefined") sessionStorage.setItem("checkout_zip", result.zipCode);
              setStep(afterAddress);
            }}
            onBack={() => setStep("identificacao")}
          />
        )}

        {step === "frete" && (
          <ShippingStep
            onContinue={(price, method) => {
              setShippingPrice(price);
              setShippingMethod(method);
              setStep("pagamento");
            }}
            onBack={() => setStep("endereco")}
          />
        )}

        {step === "pagamento" && (
          <PaymentStep
            onBack={() => setStep(hasPhysicalItem ? afterAddress : "identificacao")}
            addressId={addressId}
            shippingMethod={shippingMethod}
            guest={guest}
            guestAddress={guestAddress}
            loggedIn={loggedIn || !guest}
            onOrderPlaced={() => setOrderPlaced(true)}
          />
        )}

        {!hasPhysicalItem && items.length > 0 && (
          <p className="text-xs text-ink-soft">
            Seu pedido é 100% digital — entrega imediata após o pagamento, sem endereço nem frete.
          </p>
        )}
        {allPhysicalFreeShipping && (
          <p className="text-xs text-ink-soft">
            Frete grátis já embutido no preço. Prazo de entrega de 4 a 7 semanas, com rastreio, e 7 dias para
            arrependimento após o recebimento.
          </p>
        )}
      </div>

      <div className="lg:sticky lg:top-24 lg:self-start">
        <div className="flex flex-col gap-4">
          {step !== "pagamento" && <CouponField />}
          <CartSummary
            subtotal={subtotal}
            shipping={!hasPhysicalItem || allPhysicalFreeShipping ? 0 : shippingPrice}
            discount={coupon?.discountAmount ?? 0}
          />
        </div>
      </div>
    </div>
  );
}
