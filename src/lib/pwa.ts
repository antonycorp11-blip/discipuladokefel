import { useEffect, useState } from "react";

export type Platform = "ios" | "android";

const ua = typeof navigator === "undefined" ? "" : navigator.userAgent || "";

const isIOS =
  /iphone|ipad|ipod/i.test(ua) ||
  // iPadOS se apresenta como Mac
  (/macintosh/i.test(ua) && typeof navigator !== "undefined" && navigator.maxTouchPoints > 1);
const isAndroid = /android/i.test(ua);

export const isMobileDevice = isIOS || isAndroid;
export const devicePlatform: Platform = isAndroid ? "android" : "ios";
export const isIOSDevice = isIOS;

// A partir do Safari 26 o botão Compartilhar fica dentro do menu "•••"
const safariVersion = parseInt(ua.match(/Version\/(\d+)/)?.[1] || "0", 10);
export const isNewSafari = !isIOS || safariVersion === 0 || safariVersion >= 26;

/** Navegador onde o passo a passo não funciona igual (Instagram, Chrome no iPhone etc.) */
export const isUnsupportedBrowser =
  /FBAN|FBAV|Instagram|Line\/|TikTok|; wv\)/i.test(ua) || (isIOS && /CriOS|FxiOS|EdgiOS|GSA\//i.test(ua));

/** O app já está aberto pelo ícone da tela inicial? */
export function isStandalone(): boolean {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (window.navigator as any).standalone === true
  );
}

// O Chrome dispara este evento uma única vez, logo ao abrir. Por isso ele é
// guardado aqui, e não dentro de um componente que pode sair da tela.
let installEvent: any = null;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    installEvent = e;
    notify();
  });
  window.addEventListener("appinstalled", () => {
    installEvent = null;
    notify();
  });
}

/** Instalação em um toque (Android). `install` é null quando não disponível. */
export function useNativeInstall(): { install: (() => Promise<boolean>) | null } {
  const [, refresh] = useState(0);

  useEffect(() => {
    const l = () => refresh((n) => n + 1);
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  }, []);

  if (!installEvent) return { install: null };
  return {
    install: async () => {
      const event = installEvent;
      if (!event) return false;
      event.prompt();
      const choice = await event.userChoice;
      installEvent = null;
      notify();
      return choice?.outcome === "accepted";
    },
  };
}

/** Pede ao navegador para não apagar os dados do app (mantém o login salvo) */
export function keepStorage() {
  navigator.storage?.persist?.().catch(() => {});
}
