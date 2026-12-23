export type ProductType = "fisico" | "digital";

export type ProductStatus = "ativo" | "inativo" | "rascunho";

export interface Category {
  slug: string;
  name: string;
  description: string;
  productType: ProductType;
  parentSlug?: string;
}

export interface ProductVariation {
  id: string;
  attributes: Record<string, string>; // ex: { tamanho: "M", cor: "Azul" }
  stock: number;
  sku: string;
}


export interface Product {
  id: string;
  slug: string;
  name: string;
  type: ProductType;
  categorySlug: string;
  shortDescription: string;
  description: string;
  price: number;
  promoPrice?: number;
  status: ProductStatus;
  featured: boolean;
  images: { url: string; alt: string; mediaType: "imagem" | "video" }[];
  // Campos específicos por tipo (Etapa 3: só o bloco relevante é preenchido)
  variations?: ProductVariation[]; // físico
  digitalFormat?: string; // digital
  /** Frete grátis embutido no preço (eletrônicos). Ausente antes da migration 037. */
  freeShipping?: boolean;
  /** Tem grupos de opções (tamanho, adicionais...) que exigem escolha na página. */
  hasOptions?: boolean;
  /** Ordem na vitrine, definida arrastando no admin. */
  displayOrder?: number;
  serviceIncludes?: string[]; // serviço
}

export type OrderStatus =
  | "aguardando_pagamento"
  | "pago"
  | "em_separacao"
  | "enviado"
  | "entregue"
  | "cancelado";

export type PaymentStatus = "pendente" | "aprovado" | "recusado" | "cancelado" | "reembolsado";

export interface OrderItem {
  productName: string;
  productType: ProductType;
  variationLabel?: string;
  quantity: number;
  unitPrice: number;
}

export interface Order {
  id: string;
  createdAt: string;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  items: OrderItem[];
  subtotal: number;
  shipping: number;
  discount: number;
  total: number;
  customerName: string;
}

export interface CartItem {
  productId: string;
  productSlug: string;
  name: string;
  type: ProductType;
  variationId?: string;
  variationLabel?: string;
  /** Escolhas de opções (grupos) feitas pelo cliente. */
  optionIds?: string[];
  /** Nomes das opções escolhidas, para mostrar no carrinho. */
  optionsLabel?: string;
  quantity: number;
  unitPrice: number;
  image: string;
  /** Frete grátis embutido (eletrônico): checkout não calcula frete. */
  freeShipping?: boolean;
}

export interface FaqItem {
  question: string;
  answer: string;
  topic: string;
}
