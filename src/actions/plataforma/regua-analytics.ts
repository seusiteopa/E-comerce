"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requirePlatformAdmin } from "@/lib/platform";
import { createSupabaseServiceClient } from "@/lib/supabase/service";
import { ActionResult, actionSuccess, actionError } from "@/lib/action-result";
import { ga4MeasurementValido, ga4PropertyValido } from "@/lib/analytics/eventos";

const stepSchema = z.object({
  key: z.enum(["aviso_antes", "fim_primeiro_mes", "vencimento", "atraso", "suspensao", "reativacao"]),
  offsetDays: z.coerce.number().int().min(-30).max(90),
  enabled: z.boolean(),
  emailSubject: z.string().trim().min(2).max(160),
  emailTemplate: z.string().trim().min(2).max(2000),
  whatsappTemplate: z.string().trim().min(2).max(1000),
});

const reguaSchema = z.object({
  enabled: z.boolean(),
  emailEnabled: z.boolean(),
  whatsappEnabled: z.boolean(),
  graceDays: z.coerce.number().int().min(0).max(30),
  suspendAfterDays: z.coerce.number().int().min(1).max(90),
  steps: z.array(stepSchema).min(1).max(6),
});

/** Salva a régua de cobrança (textos, prazos e canais). Nada sai sem ligar aqui. */
export async function saveReguaAction(input: unknown): Promise<ActionResult> {
  try {
    await requirePlatformAdmin();
  } catch {
    return actionError("Acesso restrito à plataforma.");
  }
  const parsed = reguaSchema.safeParse(input);
  if (!parsed.success) return actionError(parsed.error.issues[0]?.message ?? "Confira os textos e prazos da régua.");
  const d = parsed.data;
  const service = createSupabaseServiceClient();
  const { error } = await service.from("billing_dunning_settings").upsert({
    id: 1,
    enabled: d.enabled,
    email_enabled: d.emailEnabled,
    whatsapp_enabled: d.whatsappEnabled,
    grace_days: d.graceDays,
    suspend_after_days: d.suspendAfterDays,
    updated_at: new Date().toISOString(),
  });
  if (error) return actionError("Não foi possível salvar a régua agora (migration 040 aplicada?).");
  for (const step of d.steps) {
    const { error: stepError } = await service
      .from("billing_dunning_steps")
      .update({
        offset_days: step.offsetDays,
        enabled: step.enabled,
        email_subject: step.emailSubject,
        email_template: step.emailTemplate,
        whatsapp_template: step.whatsappTemplate,
        updated_at: new Date().toISOString(),
      })
      .eq("key", step.key);
    if (stepError) return actionError("Não foi possível salvar um passo da régua agora.");
  }
  revalidatePath("/plataforma/cobrancas");
  return actionSuccess(undefined);
}

const ga4Schema = z.object({
  alvo: z.enum(["loja", "projeto"]),
  id: z.string().uuid(),
  measurementId: z.string().trim().max(40),
  propertyId: z.string().trim().max(40),
});

/** IDs do GA4 por loja/site (propriedade na conta Vecorion; credencial só em env). */
export async function saveGa4ConfigAction(input: unknown): Promise<ActionResult> {
  try {
    await requirePlatformAdmin();
  } catch {
    return actionError("Acesso restrito à plataforma.");
  }
  const parsed = ga4Schema.safeParse(input);
  if (!parsed.success) return actionError("Confira os IDs do GA4.");
  const d = parsed.data;
  if (d.measurementId && !ga4MeasurementValido(d.measurementId)) {
    return actionError("ID de medição inválido: ele começa com G- (ex.: G-ABC123XYZ).");
  }
  if (d.propertyId && !ga4PropertyValido(d.propertyId)) {
    return actionError("ID da propriedade inválido: são só números (ex.: 123456789).");
  }
  const service = createSupabaseServiceClient();
  const patch = {
    ga4_measurement_id: d.measurementId ? d.measurementId.toUpperCase() : null,
    ga4_property_id: d.propertyId || null,
  };
  const { error } =
    d.alvo === "loja"
      ? await service.from("stores").update(patch).eq("id", d.id)
      : await service.from("service_projects").update(patch).eq("id", d.id);
  if (error) return actionError("Não foi possível salvar o GA4 agora (migration 040 aplicada?).");
  revalidatePath("/plataforma/dados");
  revalidatePath("/conta/analytics");
  return actionSuccess(undefined);
}
