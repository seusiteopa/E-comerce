/**
 * Sistema de restaurante/lanchonete (serviço à parte da loja, 30/12/2026).
 *
 * A loja continua só para loja (produtos físicos/digitais/curso). Quem tem
 * restaurante ou lanchonete assina o serviço "restaurante": por baixo ele
 * reaproveita a mesma infra de tenant (stores, cardápio = categorias/produtos,
 * carrinho, pedidos, banners, logo, PWA), mas com identidade e configurações
 * próprias de comida. O discriminador é stores.store_type = 'restaurante'
 * (já existe no banco desde a migration 016; a Pama Kakis já é assim).
 *
 * As configurações próprias ficam em site_settings (key/value por tenant),
 * sem depender de migration nova: entrega/retirada, tempo de preparo,
 * pedido mínimo, taxa de entrega, bairros/região atendida e endereço.
 */

export function isRestaurante(storeType: string | null | undefined): boolean {
  return storeType === "restaurante";
}

export interface RestauranteConfig {
  /** Faz entrega (delivery). */
  entrega: boolean;
  /** Aceita retirada no local. */
  retirada: boolean;
  /** Tempo médio de preparo em minutos; null = não informado. */
  tempoPreparoMin: number | null;
  /** Pedido mínimo em centavos; null = sem mínimo. */
  pedidoMinimoCents: number | null;
  /** Taxa de entrega em centavos; null = a combinar / não informada. */
  taxaEntregaCents: number | null;
  /** Bairros/região de trabalho atendida (texto livre do dono). */
  regiao: string;
  /** Endereço do comércio. */
  endereco: string;
}

export const RESTAURANTE_KEYS = {
  entrega: "rest_entrega",
  retirada: "rest_retirada",
  tempoPreparoMin: "rest_tempo_preparo_min",
  pedidoMinimoCents: "rest_pedido_minimo_cents",
  taxaEntregaCents: "rest_taxa_entrega_cents",
  regiao: "rest_regiao",
  endereco: "rest_endereco",
} as const;

function parseBool(value: string | undefined, fallback: boolean): boolean {
  if (value === "1" || value === "true") return true;
  if (value === "0" || value === "false") return false;
  return fallback;
}

function parseNonNegativeInt(value: string | undefined): number | null {
  if (!value) return null;
  const n = Number.parseInt(value, 10);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

/** Lê a configuração do restaurante do mapa de site_settings. */
export function restauranteConfig(settings: Record<string, string | undefined>): RestauranteConfig {
  return {
    entrega: parseBool(settings[RESTAURANTE_KEYS.entrega], true),
    retirada: parseBool(settings[RESTAURANTE_KEYS.retirada], true),
    tempoPreparoMin: parseNonNegativeInt(settings[RESTAURANTE_KEYS.tempoPreparoMin]),
    pedidoMinimoCents: parseNonNegativeInt(settings[RESTAURANTE_KEYS.pedidoMinimoCents]),
    taxaEntregaCents: parseNonNegativeInt(settings[RESTAURANTE_KEYS.taxaEntregaCents]),
    regiao: settings[RESTAURANTE_KEYS.regiao]?.trim() ?? "",
    endereco: settings[RESTAURANTE_KEYS.endereco]?.trim() ?? "",
  };
}

/** Serializa a configuração para gravar em site_settings. */
export function restauranteSettings(config: RestauranteConfig): Record<string, string> {
  return {
    [RESTAURANTE_KEYS.entrega]: config.entrega ? "1" : "0",
    [RESTAURANTE_KEYS.retirada]: config.retirada ? "1" : "0",
    [RESTAURANTE_KEYS.tempoPreparoMin]: config.tempoPreparoMin?.toString() ?? "",
    [RESTAURANTE_KEYS.pedidoMinimoCents]: config.pedidoMinimoCents?.toString() ?? "",
    [RESTAURANTE_KEYS.taxaEntregaCents]: config.taxaEntregaCents?.toString() ?? "",
    [RESTAURANTE_KEYS.regiao]: config.regiao.trim(),
    [RESTAURANTE_KEYS.endereco]: config.endereco.trim(),
  };
}

/** Rótulos da interface: restaurante fala cardápio/pedido de comida, não produto. */
export function rotulosTenant(storeType: string | null | undefined) {
  if (isRestaurante(storeType)) {
    return {
      nome: "Restaurante",
      meu: "Meu restaurante",
      catalogo: "Cardápio",
      itens: "Itens do cardápio",
      pedidos: "Pedidos de comida",
      criar: "Criar meu restaurante",
    };
  }
  return {
    nome: "Loja",
    meu: "Minha loja",
    catalogo: "Catálogo",
    itens: "Produtos",
    pedidos: "Pedidos",
    criar: "Criar minha loja",
  };
}
