"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useCart } from "@/lib/cart-context";
import { registerCheckoutLeadAction } from "@/actions/checkout";
import CheckoutStepper from "@/components/checkout/CheckoutStepper";
import IdentificationStep from "@/components/checkout/IdentificationStep";
import AddressStep from "@/components/checkout/AddressStep";
import ShippingStep from "@/components/checkout/ShippingStep";
import PaymentStep from "@/components/checkout/PaymentStep";
import CartSummary from "@/components/carrinho/CartSummary";
import CouponField from "@/components/carrinho/CouponField";

type Step = "identificacao" | "endereco" | "frete" | "pagamento";

export default function CheckoutFlow({ loggedIn = false }: { loggedIn?: boolean }) {
  const { items, subtotal, coupon } = useCart();
  const hasPhysicalItem = useMemo(() => items.some((i) => i.type === "fisico"), [items]);


  const [step, setStep] = useState<Step>("identificacao");
  // Quem já está logado não precisa se identificar de novo: avança uma única vez, assim que o carrinho carrega.
  const autoAdvanced = useRef(false);
  useEffect(() => {
    if (!loggedIn || autoAdvanced.current || step !== "identificacao" || items.length === 0) return;
    autoAdvanced.current = true;
    setStep(hasPhysicalItem ? "endereco" : "pagamento");
  }, [loggedIn, step, items.length, hasPhysicalItem]);
  // Quem chega ao pagamento já está identificado: guarda o carrinho para o lembrete de 1 hora, se não concluir.
  useEffect(() => {
    if (step !== "pagamento" || items.length === 0) return;
    void registerCheckoutLeadAction({
      items: items.map((i) => ({ name: i.name, quantity: i.quantity, unitPrice: i.unitPrice })),
    });
  }, [step, items]);
  const [addressId, setAddressId] = useState<string | undefined>();
  const [shippingPrice, setShippingPrice] = useState<number | null>(null);
  const [shippingMethod, setShippingMethod] = useState<string | undefined>();

  const stepNumber = { identificacao: 1, endereco: 2, frete: 3, pagamento: 4 }[step];

  return (
    <div className="grid min-w-0 gap-8 lg:grid-cols-[1fr_360px]">
      <div className="flex flex-col gap-6">
        <CheckoutStepper currentStep={stepNumber} />

        {step === "identificacao" && (
          <IdentificationStep onContinue={() => setStep(hasPhysicalItem ? "endereco" : "pagamento")} />
        )}

        {step === "endereco" && (
          <AddressStep
            onContinue={(newAddressId, zipCode) => {
              setAddressId(newAddressId);
              if (typeof window !== "undefined") sessionStorage.setItem("checkout_zip", zipCode);
              setStep("frete");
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
            onBack={() => setStep(hasPhysicalItem ? "frete" : "identificacao")}
            addressId={addressId}
            shippingMethod={shippingMethod}
          />
        )}

        {!hasPhysicalItem && (
          <p className="text-xs text-ink-soft">
            Seu pedido é 100% digital — não é necessário informar endereço ou calcular frete.
          </p>
        )}
      </div>

      <div className="lg:sticky lg:top-24 lg:self-start">
        <div className="flex flex-col gap-4">
          {step !== "pagamento" && <CouponField />}
          <CartSummary subtotal={subtotal} shipping={hasPhysicalItem ? shippingPrice : 0} discount={coupon?.discountAmount ?? 0} />
        </div>
      </div>
    </div>
  );
}
