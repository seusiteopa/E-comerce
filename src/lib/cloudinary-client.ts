import { getCloudinarySignatureAction } from "@/actions/cloudinary";

export async function uploadFileToCloudinary(
  file: File,
  resourceType: "image" | "video",
  folder: string
): Promise<string> {
  const { cloudName, apiKey, timestamp, signature, folder: signedFolder } = await getCloudinarySignatureAction(folder);

  const formData = new FormData();
  formData.append("file", file);
  formData.append("api_key", apiKey);
  formData.append("timestamp", String(timestamp));
  formData.append("signature", signature);
  formData.append("folder", signedFolder);

  const response = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/${resourceType}/upload`, {
    method: "POST",
    body: formData,
  });

  if (!response.ok) {
    const errorBody = await response.text();
    throw new Error(`Falha no upload para o Cloudinary: ${errorBody}`);
  }

  const data = (await response.json()) as { secure_url: string };
  return data.secure_url;
}

/**
 * Sobe o arquivo digital (ebook, PDF, ZIP...) direto do navegador pro
 * Cloudinary, como recurso "raw" com um identificador ALEATÓRIO E
 * IMPOSSÍVEL DE ADIVINHAR (não segue nenhum padrão previsível, como o
 * nome do produto). O arquivo tecnicamente tem uma URL "pública" (sem
 * exigir login pra baixar), mas ela nunca é exibida em lugar nenhum do
 * site — só é entregue ao cliente depois da confirmação de pagamento,
 * igual ao fluxo anterior via Supabase Storage.
 */
export async function uploadDigitalFileToCloudinary(file: File, folder: string): Promise<{ url: string }> {
  // Sem public_id customizado — o Cloudinary já gera um identificador
  // próprio (não previsível) sozinho. Mantém a chamada o mais parecida
  // possível com o upload de foto/vídeo, que já funciona.
  const { cloudName, apiKey, timestamp, signature, folder: signedFolder } = await getCloudinarySignatureAction(folder);

  const formData = new FormData();
  formData.append("file", file);
  formData.append("api_key", apiKey);
  formData.append("timestamp", String(timestamp));
  formData.append("signature", signature);
  formData.append("folder", signedFolder);

  const sizeMb = (file.size / (1024 * 1024)).toFixed(1);

  let response: Response;
  try {
    response = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/auto/upload`, {
      method: "POST",
      body: formData,
    });
  } catch (err) {
    throw new Error(
      `Falha de conexão ao enviar o arquivo digital (${sizeMb}MB) — ${(err as Error).name}: ${(err as Error).message}. Pode ter sido uma instabilidade momentânea da rede; tente enviar de novo.`
    );
  }

  if (!response.ok) {
    const errorBody = await response.text();
    throw new Error(`Falha no upload do arquivo digital (${sizeMb}MB, status ${response.status}): ${errorBody}`);
  }

  const data = (await response.json()) as { secure_url: string };
  return { url: data.secure_url };
}

/** Igual ao upload digital, mas avisando o progresso (0-100) pra tela mostrar carregando. */
export async function uploadFileToCloudinaryWithProgress(
  file: File,
  folder: string,
  onProgress: (pct: number) => void
): Promise<{ url: string }> {
  const { cloudName, apiKey, timestamp, signature, folder: signedFolder } = await getCloudinarySignatureAction(folder);
  const formData = new FormData();
  formData.append("file", file);
  formData.append("api_key", apiKey);
  formData.append("timestamp", String(timestamp));
  formData.append("signature", signature);
  formData.append("folder", signedFolder);
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `https://api.cloudinary.com/v1_1/${cloudName}/auto/upload`);
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress(Math.round((e.loaded / e.total) * 100));
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          resolve({ url: (JSON.parse(xhr.responseText) as { secure_url: string }).secure_url });
        } catch {
          reject(new Error("Resposta inválida do envio. Tente de novo."));
        }
      } else {
        reject(new Error(`Falha no envio do ZIP (status ${xhr.status}). Tente de novo.`));
      }
    };
    xhr.onerror = () => reject(new Error("Falha de conexão ao enviar o ZIP. Tente de novo."));
    xhr.send(formData);
  });
}
