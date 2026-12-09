import { useState, useEffect } from "react";
import {
  X,
  Share,
  PlusSquare,
  MoreVertical,
  Download,
  CheckCircle2,
  Play,
  Pause,
  Smartphone,
  Sparkles,
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

type Platform = "ios" | "android";

const STEPS: Record<
  Platform,
  Array<{ title: string; subtitle: string; badge: string }>
> = {
  ios: [
    {
      badge: "Passo 1 de 3",
      title: "Toque em Compartilhar no Safari",
      subtitle: "Na barra inferior do iPhone, toque no ícone de quadrado com seta para cima.",
    },
    {
      badge: "Passo 2 de 3",
      title: "Escolha “Adicionar à Tela de Início”",
      subtitle: "Role o menu que abrir para cima e toque na opção com o ícone de “+”.",
    },
    {
      badge: "Passo 3 de 3",
      title: "Toque em “Adicionar” e pronto!",
      subtitle: "O ícone do Kefel vai aparecer junto aos seus outros aplicativos na tela inicial.",
    },
  ],
  android: [
    {
      badge: "Passo 1 de 3",
      title: "Toque nos 3 pontinhos (⋮) do Chrome",
      subtitle: "No canto superior direito do navegador, abra o menu de opções.",
    },
    {
      badge: "Passo 2 de 3",
      title: "Toque em “Instalar aplicativo”",
      subtitle: "Ou selecione “Adicionar à tela inicial” na lista do menu.",
    },
    {
      badge: "Passo 3 de 3",
      title: "Confirme em “Instalar” e pronto!",
      subtitle: "O aplicativo Kefel ficará salvo na tela inicial com acesso rápido em tela cheia.",
    },
  ],
};

function detectPlatform(): Platform {
  if (typeof navigator === "undefined") return "ios";
  const ua = navigator.userAgent || "";
  if (/android/i.test(ua)) return "android";
  return "ios";
}

export function InstallAppGuide({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const [platform, setPlatform] = useState<Platform>(detectPlatform);
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    window.addEventListener("beforeinstallprompt", handler);
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  useEffect(() => {
    if (!open || !playing) return;
    const timer = setInterval(() => {
      setStep((s) => (s + 1) % 3);
    }, 3400);
    return () => clearInterval(timer);
  }, [open, playing, platform]);

  const handleNativeInstall = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    setDeferredPrompt(null);
    onClose();
  };

  const currentStep = STEPS[platform][step];

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-[150] bg-slate-950/75 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, y: 40, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 30, scale: 0.96 }}
            transition={{ type: "spring", damping: 26, stiffness: 280 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md max-h-[92dvh] overflow-y-auto rounded-t-[2rem] sm:rounded-[2rem] bg-white dark:bg-[#0D1426] border border-white/60 dark:border-white/10 shadow-2xl p-6 space-y-5"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl btn-premium flex items-center justify-center shrink-0">
                  <Smartphone size={19} />
                </div>
                <div>
                  <h2 className="font-heading text-lg font-extrabold text-slate-900 dark:text-white leading-tight">
                    Salvar na Tela Inicial
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Use o Kefel como um aplicativo nativo
                  </p>
                </div>
              </div>
              <button
                onClick={onClose}
                className="p-2 rounded-full bg-slate-100 dark:bg-white/10 text-slate-500 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-white/15"
              >
                <X size={17} />
              </button>
            </div>

            {/* Platform Switch */}
            <div className="grid grid-cols-2 p-1 rounded-2xl bg-slate-100 dark:bg-white/5">
              {(
                [
                  { id: "ios", label: "iPhone (Safari)" },
                  { id: "android", label: "Android (Chrome)" },
                ] as const
              ).map((p) => (
                <button
                  key={p.id}
                  onClick={() => {
                    setPlatform(p.id);
                    setStep(0);
                    setPlaying(true);
                  }}
                  className={`py-2.5 text-xs font-bold rounded-xl transition-all ${
                    platform === p.id
                      ? "bg-white dark:bg-[#1B3B6B] text-slate-900 dark:text-white shadow-sm"
                      : "text-slate-500 dark:text-slate-400"
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>

            {/* Botão nativo de 1 clique no Android quando disponível */}
            {platform === "android" && deferredPrompt && (
              <button
                onClick={handleNativeInstall}
                className="w-full py-3 rounded-2xl btn-gold font-bold text-xs flex items-center justify-center gap-2"
              >
                <Download size={16} /> Instalar agora em 1 clique
              </button>
            )}

            {/* Vídeo Simulado Animado dentro do Mockup de Smartphone */}
            <div className="relative rounded-3xl bg-gradient-to-b from-slate-900 via-[#0E1B36] to-slate-950 p-4 border border-white/10 shadow-inner overflow-hidden">
              {/* Barra de progresso estilo Stories */}
              <div className="grid grid-cols-3 gap-1.5 mb-3">
                {[0, 1, 2].map((i) => (
                  <button
                    key={i}
                    onClick={() => {
                      setStep(i);
                      setPlaying(false);
                    }}
                    className="h-1 rounded-full bg-white/15 overflow-hidden"
                  >
                    <motion.div
                      key={`${platform}-${step}-${i}-${playing}`}
                      initial={{ width: i < step ? "100%" : "0%" }}
                      animate={{
                        width: i < step ? "100%" : i === step ? "100%" : "0%",
                      }}
                      transition={{
                        duration: i === step && playing ? 3.4 : 0.2,
                        ease: "linear",
                      }}
                      className="h-full bg-amber-400 rounded-full"
                    />
                  </button>
                ))}
              </div>

              {/* Tela do Celular Simulado */}
              <div className="relative mx-auto w-[230px] h-[270px] rounded-[28px] bg-slate-950 border-[5px] border-slate-700/80 shadow-2xl overflow-hidden flex flex-col">
                {/* Notch */}
                <div className="w-20 h-3.5 bg-black rounded-b-xl mx-auto z-20 shrink-0" />

                <AnimatePresence mode="wait">
                  {platform === "ios" && step === 0 && (
                    <motion.div
                      key="ios-0"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="flex-1 flex flex-col justify-between p-3 bg-gradient-to-b from-[#102447] to-[#081225]"
                    >
                      <div className="mt-4 flex flex-col items-center text-center">
                        <img src="/logo.png" alt="Kefel" className="w-11 h-11 object-contain mb-2" />
                        <p className="text-[11px] font-bold text-white">Kefel Discipulado</p>
                        <p className="text-[9px] text-blue-200/70">discipuladokefel.vercel.app</p>
                      </div>

                      {/* Safari Bottom Bar */}
                      <div className="relative bg-slate-900/95 border-t border-white/10 -mx-3 -mb-3 px-4 py-2.5 flex items-center justify-around text-slate-400">
                        <span className="text-xs opacity-40">‹</span>
                        <span className="text-xs opacity-40">›</span>
                        <div className="relative">
                          <motion.div
                            animate={{ scale: [1, 1.5, 1], opacity: [0.8, 0, 0.8] }}
                            transition={{ repeat: Infinity, duration: 1.4 }}
                            className="absolute -inset-2.5 rounded-full bg-amber-400/40"
                          />
                          <div className="relative w-7 h-7 rounded-lg bg-amber-400 text-slate-950 flex items-center justify-center shadow-lg">
                            <Share size={14} strokeWidth={2.5} />
                          </div>
                        </div>
                        <span className="text-xs opacity-40">□</span>
                      </div>
                    </motion.div>
                  )}

                  {platform === "ios" && step === 1 && (
                    <motion.div
                      key="ios-1"
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      className="flex-1 flex flex-col justify-end p-2.5 bg-slate-900/90"
                    >
                      <div className="rounded-2xl bg-slate-800 border border-white/10 p-2.5 space-y-2">
                        <div className="h-6 rounded-lg bg-white/5 px-2.5 flex items-center text-[9px] text-slate-400">
                          Copiar link
                        </div>
                        <div className="relative">
                          <motion.div
                            animate={{ scale: [1, 1.04, 1] }}
                            transition={{ repeat: Infinity, duration: 1.2 }}
                            className="rounded-xl bg-amber-400/20 border border-amber-400 px-2.5 py-2 flex items-center justify-between text-amber-300"
                          >
                            <span className="text-[10px] font-bold">Adicionar à Tela de Início</span>
                            <PlusSquare size={14} />
                          </motion.div>
                        </div>
                        <div className="h-6 rounded-lg bg-white/5 px-2.5 flex items-center text-[9px] text-slate-400">
                          Adicionar aos Favoritos
                        </div>
                      </div>
                    </motion.div>
                  )}

                  {platform === "ios" && step === 2 && (
                    <motion.div
                      key="ios-2"
                      initial={{ opacity: 0, scale: 0.94 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0 }}
                      className="flex-1 flex flex-col justify-between p-3 bg-gradient-to-b from-slate-900 to-[#0C172E]"
                    >
                      <div className="flex items-center justify-between text-[10px] border-b border-white/10 pb-2">
                        <span className="text-slate-400">Cancelar</span>
                        <span className="font-bold text-white">Tela de Início</span>
                        <motion.span
                          animate={{ scale: [1, 1.15, 1] }}
                          transition={{ repeat: Infinity, duration: 1.1 }}
                          className="px-2 py-0.5 rounded-md bg-amber-400 text-slate-950 font-extrabold"
                        >
                          Adicionar
                        </motion.span>
                      </div>

                      <div className="flex flex-col items-center justify-center flex-1 gap-2">
                        <motion.div
                          initial={{ scale: 0.6, opacity: 0 }}
                          animate={{ scale: 1, opacity: 1 }}
                          transition={{ type: "spring", delay: 0.15 }}
                          className="w-16 h-16 rounded-2xl bg-gradient-to-br from-[#1B3B6B] to-[#2563EB] p-2.5 shadow-xl shadow-blue-500/30 border border-white/20"
                        >
                          <img src="/logo.png" alt="Kefel" className="w-full h-full object-contain brightness-0 invert" />
                        </motion.div>
                        <span className="text-[11px] font-bold text-white flex items-center gap-1">
                          Kefel <CheckCircle2 size={12} className="text-emerald-400" />
                        </span>
                      </div>
                    </motion.div>
                  )}

                  {platform === "android" && step === 0 && (
                    <motion.div
                      key="and-0"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="flex-1 flex flex-col bg-gradient-to-b from-[#102447] to-[#081225]"
                    >
                      {/* Chrome Top Bar */}
                      <div className="bg-slate-900 px-3 py-2 flex items-center justify-between border-b border-white/10">
                        <div className="flex-1 mr-2 bg-slate-800 rounded-full px-2.5 py-1 text-[8px] text-slate-300 truncate">
                          discipuladokefel.vercel.app
                        </div>
                        <div className="relative">
                          <motion.div
                            animate={{ scale: [1, 1.55, 1], opacity: [0.8, 0, 0.8] }}
                            transition={{ repeat: Infinity, duration: 1.4 }}
                            className="absolute -inset-2 rounded-full bg-amber-400/40"
                          />
                          <div className="relative w-6 h-6 rounded-full bg-amber-400 text-slate-950 flex items-center justify-center">
                            <MoreVertical size={13} strokeWidth={2.6} />
                          </div>
                        </div>
                      </div>
                      <div className="flex-1 flex flex-col items-center justify-center">
                        <img src="/logo.png" alt="Kefel" className="w-11 h-11 object-contain mb-2" />
                        <p className="text-[11px] font-bold text-white">Kefel Discipulado</p>
                      </div>
                    </motion.div>
                  )}

                  {platform === "android" && step === 1 && (
                    <motion.div
                      key="and-1"
                      initial={{ opacity: 0, x: 14 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0 }}
                      className="flex-1 p-2.5 bg-slate-900/90 flex justify-end items-start"
                    >
                      <div className="w-44 rounded-2xl bg-slate-800 border border-white/10 p-2 space-y-1.5 shadow-xl">
                        <div className="px-2 py-1.5 text-[9px] text-slate-400">Nova guia</div>
                        <div className="px-2 py-1.5 text-[9px] text-slate-400">Favoritos</div>
                        <motion.div
                          animate={{ scale: [1, 1.04, 1] }}
                          transition={{ repeat: Infinity, duration: 1.2 }}
                          className="px-2.5 py-2 rounded-xl bg-amber-400/20 border border-amber-400 text-amber-300 flex items-center gap-2"
                        >
                          <Download size={13} />
                          <span className="text-[10px] font-bold">Instalar aplicativo</span>
                        </motion.div>
                        <div className="px-2 py-1.5 text-[9px] text-slate-400">Configurações</div>
                      </div>
                    </motion.div>
                  )}

                  {platform === "android" && step === 2 && (
                    <motion.div
                      key="and-2"
                      initial={{ opacity: 0, scale: 0.92 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0 }}
                      className="flex-1 p-3 bg-slate-900/95 flex items-center justify-center"
                    >
                      <div className="w-full rounded-2xl bg-slate-800 border border-white/10 p-3.5 text-center space-y-2.5 shadow-xl">
                        <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#1B3B6B] to-[#2563EB] p-2 mx-auto shadow-lg">
                          <img src="/logo.png" alt="Kefel" className="w-full h-full object-contain brightness-0 invert" />
                        </div>
                        <p className="text-[11px] font-bold text-white">Instalar Kefel?</p>
                        <motion.div
                          animate={{ scale: [1, 1.08, 1] }}
                          transition={{ repeat: Infinity, duration: 1.2 }}
                          className="w-full py-1.5 rounded-xl bg-amber-400 text-slate-950 text-[10px] font-extrabold"
                        >
                          Instalar
                        </motion.div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Play / Pause */}
              <button
                onClick={() => setPlaying((p) => !p)}
                className="absolute bottom-3 right-3 p-2 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors"
                title={playing ? "Pausar animação" : "Reproduzir animação"}
              >
                {playing ? <Pause size={13} /> : <Play size={13} />}
              </button>
            </div>

            {/* Texto do Passo Atual */}
            <div className="text-center space-y-1.5 px-2">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400 text-[11px] font-bold">
                <Sparkles size={11} /> {currentStep.badge}
              </span>
              <h3 className="font-heading text-base font-extrabold text-slate-900 dark:text-white">
                {currentStep.title}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                {currentStep.subtitle}
              </p>
            </div>

            {/* Botões de Passo + Fechar */}
            <div className="flex items-center gap-2 pt-1">
              <button
                onClick={() => {
                  setStep((s) => (s + 2) % 3);
                  setPlaying(false);
                }}
                className="px-4 py-3 rounded-2xl bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-300 text-xs font-bold"
              >
                Anterior
              </button>
              <button
                onClick={() => {
                  if (step < 2) {
                    setStep((s) => s + 1);
                    setPlaying(false);
                  } else {
                    onClose();
                  }
                }}
                className="flex-1 py-3 rounded-2xl btn-premium text-xs font-bold"
              >
                {step < 2 ? "Próximo passo" : "Entendi, vamos lá!"}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
