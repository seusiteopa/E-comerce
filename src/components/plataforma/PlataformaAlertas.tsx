"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Bell, BellOff } from "lucide-react";
import PushToggle from "@/components/admin/PushToggle";
import { diffNovidades, type Alerta, type Novidades } from "@/lib/plataforma/alertas";

const SOUND_KEY = "vecorion-plataforma-som";
const POLL_MS = 15000;

/** Toca dois tons curtos, como um aviso de cliente novo. Precisa de um toque prévio na página (regra dos navegadores). */
function beep(ctx: AudioContext) {
  const now = ctx.currentTime;
  [[880, 0], [1175, 0.18]].forEach(([freq, offset]) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, now + offset);
    gain.gain.exponentialRampToValueAtTime(0.35, now + offset + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.3);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now + offset);
    osc.stop(now + offset + 0.32);
  });
}

export default function PlataformaAlertas() {
  const [soundOn, setSoundOn] = useState(false);
  const [alerts, setAlerts] = useState<Alerta[]>([]);
  const ctxRef = useRef<AudioContext | null>(null);
  const prevRef = useRef<Novidades | null>(null);
  const soundRef = useRef(false);

  useEffect(() => {
    soundRef.current = soundOn;
  }, [soundOn]);

  useEffect(() => {
    try {
      if (window.localStorage.getItem(SOUND_KEY) === "1") queueMicrotask(() => setSoundOn(true));
    } catch {
      // sem armazenamento: o som começa desligado
    }
  }, []);

  const audio = useCallback(() => {
    if (!ctxRef.current) {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (Ctor) ctxRef.current = new Ctor();
    }
    void ctxRef.current?.resume();
    return ctxRef.current;
  }, []);

  function toggleSound() {
    const next = !soundOn;
    setSoundOn(next);
    try {
      window.localStorage.setItem(SOUND_KEY, next ? "1" : "0");
    } catch {
      // ignora
    }
    if (next) {
      const ctx = audio();
      if (ctx) beep(ctx);
    }
  }

  useEffect(() => {
    // Se o som já estava ligado, o primeiro toque na página libera o áudio do navegador.
    const unlock = () => {
      if (soundRef.current) audio();
    };
    window.addEventListener("pointerdown", unlock, { once: true });
    return () => window.removeEventListener("pointerdown", unlock);
  }, [audio]);

  useEffect(() => {
    let stopped = false;
    async function poll() {
      try {
        const res = await fetch("/api/plataforma/novidades", { cache: "no-store" });
        if (!res.ok || stopped) return;
        const next = (await res.json()) as Novidades;
        const fresh = diffNovidades(prevRef.current, next);
        prevRef.current = next;
        if (fresh.length === 0) return;
        setAlerts((prev) => [...fresh, ...prev].slice(0, 5));
        if (soundRef.current) {
          const ctx = audio();
          if (ctx) beep(ctx);
        }
        if (document.hidden && "Notification" in window && Notification.permission === "granted") {
          new Notification("Vecorion", { body: fresh.map((a) => a.text).join(" · ") });
        }
      } catch {
        // sem rede agora: tenta de novo no próximo ciclo
      }
    }
    void poll();
    const id = setInterval(poll, POLL_MS);
    return () => {
      stopped = true;
      clearInterval(id);
    };
  }, [audio]);

  return (
    <>
      <div className="flex flex-wrap items-center gap-3 border-b border-line bg-surface px-4 py-2 text-sm">
        <button
          type="button"
          onClick={toggleSound}
          aria-pressed={soundOn}
          className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold ${soundOn ? "border-navy bg-navy text-white" : "border-line text-ink"}`}
        >
          {soundOn ? <Bell size={14} aria-hidden="true" /> : <BellOff size={14} aria-hidden="true" />}
          {soundOn ? "Som de aviso ligado" : "Ligar som de aviso"}
        </button>
        <span className="text-xs text-ink-soft">Avisa quando chegar pedido de site, imagens, vídeo ou loja nova.</span>
        <div className="ml-auto"><PushToggle /></div>
      </div>

      {alerts.length > 0 && (
        <div className="fixed right-4 top-4 z-[70] flex w-[min(92vw,360px)] flex-col gap-2" role="status">
          {alerts.map((a) => (
            <div key={a.key} className="flex items-start justify-between gap-3 rounded-xl border border-navy/30 bg-surface p-3 shadow-lg">
              <Link href={a.href} onClick={() => setAlerts((p) => p.filter((x) => x.key !== a.key))} className="text-sm font-semibold text-navy hover:underline">{a.text}</Link>
              <button type="button" aria-label="Dispensar aviso" onClick={() => setAlerts((p) => p.filter((x) => x.key !== a.key))} className="text-ink-soft hover:text-ink">✕</button>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
