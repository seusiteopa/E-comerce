"use client";

import { useState } from "react";

const EMAIL = "vecorionsuporte@gmail.com";
const MCC = "102-884-2125";

function Copiar({ valor, rotulo }: { valor: string; rotulo: string }) {
  const [ok, setOk] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try { await navigator.clipboard.writeText(valor); setOk(true); } catch { setOk(false); }
      }}
      className="min-h-12 rounded-full bg-navy px-5 py-3 text-base font-bold text-white"
    >
      {ok ? "Copiado ✓" : rotulo}
    </button>
  );
}

function Passos({ itens }: { itens: React.ReactNode[] }) {
  return (
    <ol className="flex flex-col gap-3">
      {itens.map((item, i) => (
        <li key={i} className="flex gap-3 text-base leading-relaxed text-ink">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-navy text-base font-bold text-white">{i + 1}</span>
          <span className="pt-1">{item}</span>
        </li>
      ))}
    </ol>
  );
}

export default function AutorizacaoPassoAPasso({ tipo }: { tipo: "redes-sociais" | "gestao-anuncios" }) {
  return (
    <section className="flex flex-col gap-5 rounded-3xl border border-line bg-surface p-5 shadow-sm sm:p-6" aria-label="Passo a passo para autorizar a Vecorion">
      <div>
        <h3 className="text-xl font-bold text-ink">Autorize a Vecorion — passo a passo</h3>
        <p className="mt-2 text-base leading-relaxed text-ink-soft">
          Para a Vecorion {tipo === "redes-sociais" ? "publicar nas suas redes sociais todos os dias" : "cuidar dos seus anúncios"},
          você autoriza na <strong>sua própria conta</strong>, como gerente/editor. <strong>Nunca passe sua senha</strong> para ninguém.
          Você pode tirar a autorização quando quiser.
        </p>
      </div>

      {tipo === "redes-sociais" && (
        <>
          <div className="rounded-2xl bg-paper p-4">
            <p className="mb-3 text-lg font-bold text-ink">Instagram e Facebook (Meta Business Suite)</p>
            <Passos itens={[
              <>Se ainda não tem, crie sua conta de empresa no <strong>Meta Business Suite</strong> e conecte seu Instagram e sua Página do Facebook. Se já tem, entre nela.</>,
              <>Toque em <strong>Configurações</strong> (engrenagem) e depois em <strong>Configurações da empresa</strong>.</>,
              <>No menu, toque em <strong>Parceiros</strong> (ou <strong>Pessoas</strong>) e depois em <strong>Adicionar</strong>.</>,
              <>Autorize o portfólio/empresa <strong>Vecorion</strong>. Se pedir um e-mail, coloque <strong>{EMAIL}</strong>.</>,
              <>Escolha sua Página e seu Instagram e libere a permissão de <strong>publicar e gerenciar conteúdo</strong> (editor/gerente).</>,
              <>Toque em <strong>Salvar/Confirmar</strong>. Pronto: a Vecorion já consegue publicar por você.</>,
            ]} />
            <div className="mt-4 flex flex-wrap gap-3">
              <a href="https://business.facebook.com/" target="_blank" rel="noopener noreferrer" className="flex min-h-12 items-center rounded-full bg-ciano px-5 py-3 text-base font-bold text-navy-deep">Abrir o Meta Business Suite</a>
              <Copiar valor={EMAIL} rotulo="Copiar nosso e-mail" />
            </div>
          </div>
          <div className="rounded-2xl bg-paper p-4">
            <p className="mb-3 text-lg font-bold text-ink">YouTube (Shorts)</p>
            <Passos itens={[
              <>Entre no <strong>YouTube Studio</strong> com a conta do seu canal.</>,
              <>Toque em <strong>Configurações → Permissões → Convidar</strong>.</>,
              <>Coloque <strong>{EMAIL}</strong> e escolha <strong>Editor</strong>.</>,
              <>Toque em <strong>Enviar convite</strong>. Pronto.</>,
            ]} />
            <div className="mt-4 flex flex-wrap gap-3">
              <a href="https://studio.youtube.com/" target="_blank" rel="noopener noreferrer" className="flex min-h-12 items-center rounded-full bg-ciano px-5 py-3 text-base font-bold text-navy-deep">Abrir o YouTube Studio</a>
              <Copiar valor={EMAIL} rotulo="Copiar nosso e-mail" />
            </div>
          </div>
        </>
      )}

      {tipo === "gestao-anuncios" && (
        <>
          <div className="rounded-2xl bg-paper p-4">
            <p className="mb-3 text-lg font-bold text-ink">Google Ads</p>
            <Passos itens={[
              <>Se ainda não tem, crie sua conta no <strong>Google Ads</strong>. Se já tem, entre nela. O anúncio é pago por você, na sua conta.</>,
              <>Toque em <strong>Ferramentas e configurações</strong> (ou <strong>Administrador</strong>).</>,
              <>Toque em <strong>Acesso e segurança</strong> e depois na aba <strong>Gerentes</strong>.</>,
              <>Toque no <strong>+</strong> e coloque o nosso ID de gerente: <strong>{MCC}</strong>.</>,
              <>Toque em <strong>Enviar solicitação</strong> e confirme. Pronto: a Vecorion já consegue cuidar dos seus anúncios no Google.</>,
            ]} />
            <div className="mt-4 flex flex-wrap gap-3">
              <a href="https://ads.google.com/" target="_blank" rel="noopener noreferrer" className="flex min-h-12 items-center rounded-full bg-ciano px-5 py-3 text-base font-bold text-navy-deep">Abrir o Google Ads</a>
              <Copiar valor={MCC} rotulo="Copiar nosso ID" />
            </div>
          </div>
          <div className="rounded-2xl bg-paper p-4">
            <p className="mb-3 text-lg font-bold text-ink">Facebook e Instagram Ads (Meta)</p>
            <Passos itens={[
              <>Entre no <strong>Meta Business Suite</strong> da sua empresa (crie a conta se ainda não tiver).</>,
              <>Toque em <strong>Configurações da empresa → Parceiros</strong> (ou <strong>Pessoas</strong>) e depois em <strong>Adicionar</strong>.</>,
              <>Autorize o portfólio/empresa <strong>Vecorion</strong>. Se pedir um e-mail, coloque <strong>{EMAIL}</strong>.</>,
              <>Escolha sua <strong>conta de anúncios</strong> e libere a permissão de <strong>gerenciar campanhas</strong>.</>,
              <>Toque em <strong>Salvar/Confirmar</strong>. Pronto.</>,
            ]} />
            <div className="mt-4 flex flex-wrap gap-3">
              <a href="https://business.facebook.com/" target="_blank" rel="noopener noreferrer" className="flex min-h-12 items-center rounded-full bg-ciano px-5 py-3 text-base font-bold text-navy-deep">Abrir o Meta Business Suite</a>
              <Copiar valor={EMAIL} rotulo="Copiar nosso e-mail" />
            </div>
          </div>
        </>
      )}

      <p className="text-base leading-relaxed text-ink-soft">
        Travou em algum passo? Chama a Vecorion que a gente te guia tela por tela. E lembre: autorização é só permissão —
        sua conta e sua senha continuam só suas.
      </p>
    </section>
  );
}
