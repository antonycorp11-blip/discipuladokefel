import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  BookOpen,
  Bookmark,
  Check,
  ChevronLeft,
  Clock,
  Copy,
  Download,
  Ellipsis,
  EllipsisVertical,
  Glasses,
  HeartHandshake,
  Home,
  Link2,
  Pause,
  Play,
  Plus,
  Search,
  Settings,
  Share,
  SquarePlus,
  Star,
  Trophy,
  X,
  type LucideIcon,
} from "lucide-react";
import { motion, AnimatePresence, useReducedMotion } from "motion/react";
import { useAuth } from "@/context/AuthContext";
import {
  devicePlatform,
  isIOSDevice,
  isNewSafari,
  isStandalone,
  isUnsupportedBrowser,
  useNativeInstall,
  type Platform,
} from "@/lib/pwa";

// ── Roteiro da animação ─────────────────────────────────────────
// O celular desenhado tem tamanho fixo (W x H). Todas as posições abaixo são
// nessas coordenadas, e o conjunto é redimensionado para caber na tela.
const W = 260;
const H = 500;

interface Beat {
  /** Passo do texto a que esta cena pertence */
  step: number;
  /** Duração em ms */
  ms: number;
  /** Camadas visíveis */
  menu?: boolean;
  sheet?: boolean;
  sheetScroll?: number;
  dialog?: boolean;
  home?: boolean;
  icon?: boolean;
  app?: boolean;
  /** Dedo: posição e toque */
  at?: [number, number];
  tap?: boolean;
  /** Destaque: x, y, largura, altura, raio */
  ring?: [number, number, number, number, number];
}

interface Script {
  steps: Array<{ title: string; text: string }>;
  beats: Beat[];
}

const HOME_ICON: [number, number] = [99, 240];

const openAppBeats = (step: number): Beat[] => [
  { step, ms: 700, home: true },
  { step, ms: 1200, home: true, icon: true, at: [190, 420] },
  { step, ms: 1000, home: true, icon: true, at: HOME_ICON, ring: [73, 214, 52, 52, 15] },
  { step, ms: 400, home: true, icon: true, at: HOME_ICON, tap: true, ring: [73, 214, 52, 52, 15] },
  { step, ms: 3400, home: true, icon: true, app: true },
];

const lastStep = {
  title: "Pronto! Abra pelo ícone",
  text: "O Kefel fica junto dos seus apps. Tocou, entrou.",
};

const IOS_NEW: Script = {
  steps: [
    { title: "Toque nos três pontinhos", text: "Eles ficam embaixo, no canto direito do Safari." },
    { title: "Toque em Compartilhar", text: "É a opção com o quadrado e a seta para cima." },
    { title: "Adicionar à Tela de Início", text: "Role a lista para cima até achar. Se não aparecer, toque em Ver mais." },
    { title: "Toque em Adicionar", text: "Deixe ligada a opção de abrir como app." },
    lastStep,
  ],
  beats: [
    { step: 0, ms: 900, at: [150, 330] },
    { step: 0, ms: 1300, at: [233, 466], ring: [214, 447, 38, 38, 19] },
    { step: 0, ms: 400, at: [233, 466], tap: true, ring: [214, 447, 38, 38, 19] },
    { step: 1, ms: 800, menu: true, at: [215, 420] },
    { step: 1, ms: 1200, menu: true, at: [160, 292], ring: [97, 274, 146, 34, 12] },
    { step: 1, ms: 400, menu: true, at: [160, 292], tap: true, ring: [97, 274, 146, 34, 12] },
    { step: 2, ms: 900, sheet: true, at: [140, 440] },
    { step: 2, ms: 1100, sheet: true, sheetScroll: -108, at: [140, 330] },
    { step: 2, ms: 1200, sheet: true, sheetScroll: -108, at: [150, 377], ring: [16, 358, 228, 38, 12] },
    { step: 2, ms: 400, sheet: true, sheetScroll: -108, at: [150, 377], tap: true, ring: [16, 358, 228, 38, 12] },
    { step: 3, ms: 900, dialog: true, at: [170, 300] },
    { step: 3, ms: 1200, dialog: true, at: [212, 71], ring: [180, 56, 66, 30, 15] },
    { step: 3, ms: 400, dialog: true, at: [212, 71], tap: true, ring: [180, 56, 66, 30, 15] },
    ...openAppBeats(4),
  ],
};

const IOS_CLASSIC: Script = {
  steps: [
    { title: "Toque em Compartilhar", text: "É o quadrado com a seta para cima, no meio da barra de baixo." },
    ...IOS_NEW.steps.slice(2, 3).map((s) => ({ ...s, text: "Role a lista para cima até achar essa opção." })),
    { title: "Toque em Adicionar", text: "Fica no canto de cima, do lado direito." },
    lastStep,
  ],
  beats: [
    { step: 0, ms: 900, at: [190, 330] },
    { step: 0, ms: 1300, at: [130, 470], ring: [111, 451, 38, 38, 12] },
    { step: 0, ms: 400, at: [130, 470], tap: true, ring: [111, 451, 38, 38, 12] },
    ...IOS_NEW.beats.filter((b) => b.step === 2 || b.step === 3).map((b) => ({ ...b, step: b.step - 1 })),
    ...openAppBeats(3),
  ],
};

const ANDROID: Script = {
  steps: [
    { title: "Toque nos três pontinhos", text: "Eles ficam no alto da tela, no canto direito do Chrome." },
    { title: "Adicionar à tela inicial", text: "Em alguns celulares aparece como Instalar aplicativo." },
    { title: "Toque em Instalar", text: "Se o celular perguntar, escolha Instalar, e não Criar atalho." },
    lastStep,
  ],
  beats: [
    { step: 0, ms: 900, at: [150, 300] },
    { step: 0, ms: 1300, at: [239, 49], ring: [222, 32, 34, 34, 17] },
    { step: 0, ms: 400, at: [239, 49], tap: true, ring: [222, 32, 34, 34, 17] },
    { step: 1, ms: 800, menu: true, at: [215, 110] },
    { step: 1, ms: 1300, menu: true, at: [165, 211], ring: [80, 193, 168, 36, 10] },
    { step: 1, ms: 400, menu: true, at: [165, 211], tap: true, ring: [80, 193, 168, 36, 10] },
    { step: 2, ms: 900, dialog: true, at: [150, 400] },
    { step: 2, ms: 1200, dialog: true, at: [194, 321], ring: [158, 303, 72, 36, 18] },
    { step: 2, ms: 400, dialog: true, at: [194, 321], tap: true, ring: [158, 303, 72, 36, 18] },
    ...openAppBeats(3),
  ],
};

// ── Peças do celular ────────────────────────────────────────────
const SPRING = { type: "spring", stiffness: 260, damping: 30 } as const;

function KefelIcon({ size }: { size: number }) {
  return (
    <img
      src="/icon-192.png"
      alt=""
      draggable={false}
      style={{ width: size, height: size, borderRadius: size * 0.24 }}
      className="block shadow-md"
    />
  );
}

function MenuRow({ icon: Icon, label, height = 34 }: { icon: LucideIcon; label: string; height?: number }) {
  return (
    <div style={{ height }} className="px-3 flex items-center gap-2.5 text-[12px] text-slate-800 whitespace-nowrap">
      <Icon size={15} className="text-slate-600 shrink-0" />
      {label}
    </div>
  );
}

/** Site aberto no navegador */
function PageLayer({ top }: { top: number }) {
  return (
    <div className="absolute inset-0 bg-[#EEF2FA]" style={{ paddingTop: top }}>
      <div className="mx-4 mt-3 h-[150px] rounded-2xl hero-celestial flex flex-col items-center justify-center text-white">
        <img src="/logo-mark.png" alt="" className="w-16 h-16" />
        <p className="font-heading text-[13px] font-extrabold mt-1">Kefel Discipulado</p>
      </div>
      {[88, 70, 80].map((w, i) => (
        <div key={i} className="mx-4 mt-3 h-12 rounded-xl bg-white flex items-center px-3 gap-2.5">
          <div className="w-7 h-7 rounded-lg bg-[#1B3B6B]/10" />
          <div className="h-2 rounded-full bg-slate-200" style={{ width: `${w}px` }} />
        </div>
      ))}
    </div>
  );
}

function HomeLayer({ showIcon }: { showIcon: boolean }) {
  const colors = ["#34C759", "#FF9F0A", "#5AC8FA", "#FF375F", "#AF52DE", "#64748B", "#0A84FF", "#FFD60A", "#30B0C7"];
  const slots = Array.from({ length: 9 }, (_, i) => ({
    x: 18 + (i % 4) * 58,
    y: 62 + Math.floor(i / 4) * 78,
    color: colors[i],
  }));
  return (
    <div className="absolute inset-0 bg-gradient-to-b from-[#1E3A6E] via-[#4A6FA5] to-[#E3B778]">
      {slots.map((s, i) => (
        <div key={i} className="absolute" style={{ left: s.x, top: s.y }}>
          <div className="w-[46px] h-[46px] rounded-[11px] opacity-85" style={{ background: s.color }} />
          <div className="w-7 h-1 rounded-full bg-white/50 mx-auto mt-2" />
        </div>
      ))}
      <AnimatePresence>
        {showIcon && (
          <motion.div
            key="kefel"
            className="absolute flex flex-col items-center"
            style={{ left: 76, top: 217, width: 46 }}
            initial={{ scale: 0, y: -60, rotate: -12 }}
            animate={{ scale: 1, y: 0, rotate: 0 }}
            transition={{ type: "spring", stiffness: 300, damping: 15 }}
          >
            <KefelIcon size={46} />
            <span className="text-[10px] font-semibold text-white mt-1">Kefel</span>
          </motion.div>
        )}
      </AnimatePresence>
      <div className="absolute left-3 right-3 bottom-3 h-[62px] rounded-3xl bg-white/25 flex items-center justify-around px-2">
        {["#34C759", "#0A84FF", "#F8FAFC", "#FF9F0A"].map((c) => (
          <div key={c} className="w-[42px] h-[42px] rounded-[11px]" style={{ background: c }} />
        ))}
      </div>
    </div>
  );
}

function AppLayer({ name }: { name: string }) {
  return (
    <motion.div
      className="absolute inset-0 bg-[#F4F6FB] overflow-hidden"
      style={{ transformOrigin: `${HOME_ICON[0]}px ${HOME_ICON[1]}px` }}
      initial={{ scale: 0.12, opacity: 0, borderRadius: 120 }}
      animate={{ scale: 1, opacity: 1, borderRadius: 0 }}
      exit={{ opacity: 0 }}
      transition={{ type: "spring", stiffness: 190, damping: 26 }}
    >
      <div className="mx-3.5 mt-12 rounded-2xl hero-celestial p-4 text-white">
        <img src="/logo-mark.png" alt="" className="w-10 h-10 -ml-1" />
        <p className="font-heading text-[17px] font-extrabold mt-2">Paz{name ? `, ${name}` : ""}!</p>
        <p className="text-[11px] text-blue-100/90 mt-0.5">Que bom te ver de novo</p>
      </div>
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.5, ...SPRING }}
        className="mx-3.5 mt-3 rounded-2xl bg-emerald-600 text-white px-3.5 py-3 flex items-center gap-2.5"
      >
        <motion.span
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ delay: 0.75, type: "spring", stiffness: 400, damping: 14 }}
          className="w-7 h-7 rounded-full bg-white text-emerald-600 flex items-center justify-center shrink-0"
        >
          <Check size={16} strokeWidth={3} />
        </motion.span>
        <span className="text-[12px] font-bold leading-tight">Entrou direto, sem pedir senha</span>
      </motion.div>
      <div className="grid grid-cols-2 gap-2.5 mx-3.5 mt-3">
        {[BookOpen, HeartHandshake, Trophy, Star].map((Icon, i) => (
          <motion.div
            key={i}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 + i * 0.07 }}
            className="h-[62px] rounded-2xl bg-white flex items-center justify-center text-[#1B3B6B]"
          >
            <Icon size={20} />
          </motion.div>
        ))}
      </div>
      <div className="absolute left-3.5 right-3.5 bottom-4 h-12 rounded-2xl bg-white shadow-sm flex items-center justify-around text-slate-400">
        <Home size={17} className="text-[#1B3B6B]" />
        <BookOpen size={17} />
        <Trophy size={17} />
        <HeartHandshake size={17} />
      </div>
    </motion.div>
  );
}

/** Menu Compartilhar do iPhone */
function ShareSheet({ scroll }: { scroll: number }) {
  return (
    <motion.div
      className="absolute inset-x-0 bottom-0 h-[330px] rounded-t-3xl bg-[#F2F2F7] overflow-hidden shadow-[0_-12px_40px_rgba(0,0,0,0.25)]"
      initial={{ y: 340 }}
      animate={{ y: 0 }}
      exit={{ y: 340 }}
      transition={SPRING}
    >
      <div className="relative z-10 bg-[#F2F2F7] px-4 pt-3.5 pb-3 flex items-center gap-2.5 border-b border-slate-300/60">
        <KefelIcon size={34} />
        <div>
          <p className="text-[12px] font-bold text-slate-900">Kefel Discipulado</p>
          <p className="text-[10px] text-slate-500">discipuladokefel.vercel.app</p>
        </div>
      </div>
      <motion.div animate={{ y: scroll }} transition={{ duration: 0.75, ease: [0.3, 0.7, 0.2, 1] }}>
        <div className="flex justify-around px-3 py-3 h-[82px]">
          {["#34C759", "#0A84FF", "#FF375F", "#FF9F0A"].map((c) => (
            <div key={c}>
              <div className="w-11 h-11 rounded-xl" style={{ background: c }} />
              <div className="w-7 h-1 rounded-full bg-slate-300 mx-auto mt-2" />
            </div>
          ))}
        </div>
        <div className="mx-4 rounded-2xl bg-white divide-y divide-slate-100">
          <MenuRow icon={Copy} label="Copiar" height={38} />
          <MenuRow icon={Glasses} label="Adicionar à Lista de Leitura" height={38} />
          <MenuRow icon={Bookmark} label="Adicionar aos Favoritos" height={38} />
          <MenuRow icon={Search} label="Buscar na Página" height={38} />
          <div className="font-bold">
            <MenuRow icon={SquarePlus} label="Adicionar à Tela de Início" height={38} />
          </div>
          <MenuRow icon={Settings} label="Editar Ações" height={38} />
        </div>
      </motion.div>
    </motion.div>
  );
}

function IosDialog({ withToggle }: { withToggle: boolean }) {
  return (
    <motion.div
      className="absolute inset-x-0 bottom-0 top-[44px] rounded-t-3xl bg-[#F2F2F7]"
      initial={{ y: 470 }}
      animate={{ y: 0 }}
      exit={{ y: 470 }}
      transition={SPRING}
    >
      <div className="h-[54px] px-3.5 flex items-center justify-between">
        <span className="w-7 h-7 rounded-full bg-white flex items-center justify-center text-slate-600">
          <X size={14} />
        </span>
        <span className="text-[11px] font-bold text-slate-900">Tela de Início</span>
        <span className="w-[62px] h-[26px] rounded-full bg-[#0A84FF] text-white text-[11px] font-bold flex items-center justify-center">
          Adicionar
        </span>
      </div>
      <div className="mx-3.5 mt-2 rounded-2xl bg-white p-3 flex items-center gap-3">
        <KefelIcon size={48} />
        <div className="flex-1">
          <p className="text-[14px] font-bold text-slate-900 border-b border-slate-200 pb-1">Kefel</p>
          <p className="text-[10px] text-slate-500 pt-1">discipuladokefel.vercel.app</p>
        </div>
      </div>
      {withToggle && (
        <div className="mx-3.5 mt-3 rounded-2xl bg-white px-3.5 h-11 flex items-center justify-between">
          <span className="text-[12px] text-slate-900">Abrir como App da Web</span>
          <span className="w-9 h-[22px] rounded-full bg-[#34C759] p-[2px] flex justify-end">
            <span className="w-[18px] h-[18px] rounded-full bg-white" />
          </span>
        </div>
      )}
    </motion.div>
  );
}

function IosBrowser({ classic }: { classic: boolean }) {
  return (
    <>
      <PageLayer top={30} />
      {classic ? (
        <div className="absolute inset-x-0 bottom-0 h-[92px] bg-[#F7F7F9] border-t border-slate-300/70">
          <div className="mx-4 mt-2 h-8 rounded-xl bg-white text-[11px] text-slate-600 flex items-center justify-center">
            discipuladokefel.vercel.app
          </div>
          <div className="absolute inset-x-0 top-[43px] h-10 text-[#0A84FF]">
            <ChevronLeft size={20} className="absolute left-5 top-2.5" />
            <Share size={19} className="absolute left-[120.5px] top-[9.5px]" />
            <BookOpen size={18} className="absolute right-16 top-2.5" />
            <Copy size={18} className="absolute right-5 top-2.5" />
          </div>
        </div>
      ) : (
        <div className="absolute inset-x-2 bottom-[15px] h-[38px] flex gap-1.5 text-slate-700">
          <span className="w-[38px] rounded-full bg-white shadow-md flex items-center justify-center">
            <ChevronLeft size={17} />
          </span>
          <span className="flex-1 rounded-full bg-white shadow-md text-[10.5px] flex items-center justify-center">
            discipuladokefel...
          </span>
          <span className="w-[38px] rounded-full bg-white shadow-md flex items-center justify-center">
            <Ellipsis size={18} />
          </span>
        </div>
      )}
    </>
  );
}

function AndroidBrowser() {
  return (
    <>
      <PageLayer top={68} />
      <div className="absolute inset-x-0 top-0 h-[68px] bg-white border-b border-slate-200">
        <div className="absolute left-3 right-12 top-[33px] h-8 rounded-full bg-slate-100 text-[11px] text-slate-600 flex items-center px-3.5">
          discipuladokefel.vercel.app
        </div>
        <EllipsisVertical size={18} className="absolute left-[230px] top-10 text-slate-700" />
      </div>
    </>
  );
}

function AndroidDialog() {
  return (
    <motion.div
      className="absolute inset-0 bg-black/45"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
    >
      <motion.div
        className="absolute left-5 right-5 top-[180px] h-[172px] rounded-3xl bg-white p-5"
        initial={{ scale: 0.85 }}
        animate={{ scale: 1 }}
        transition={SPRING}
      >
        <p className="text-[15px] font-bold text-slate-900">Instalar app</p>
        <div className="flex items-center gap-3 mt-3.5">
          <KefelIcon size={42} />
          <div>
            <p className="text-[13px] font-semibold text-slate-900">Kefel</p>
            <p className="text-[10px] text-slate-500">discipuladokefel.vercel.app</p>
          </div>
        </div>
        <span className="absolute left-[62px] top-[131px] text-[12px] font-bold text-slate-500 leading-5">Cancelar</span>
        <span className="absolute left-[142px] top-[126px] w-[64px] h-[30px] rounded-full bg-[#1B3B6B] text-white text-[12px] font-bold flex items-center justify-center">
          Instalar
        </span>
      </motion.div>
    </motion.div>
  );
}

function PopMenu({ className, origin, children }: { className: string; origin: string; children: ReactNode }) {
  return (
    <motion.div
      className={`absolute bg-white shadow-2xl ${className}`}
      style={{ transformOrigin: origin }}
      initial={{ opacity: 0, scale: 0.4 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.7 }}
      transition={{ type: "spring", stiffness: 380, damping: 28 }}
    >
      {children}
    </motion.div>
  );
}

function PhoneScene({ beat, platform, classic, name }: { beat: Beat; platform: Platform; classic: boolean; name: string }) {
  const isIos = platform === "ios";
  return (
    <div
      aria-hidden
      className="relative rounded-[44px] bg-[#0B1220] p-[9px] shadow-[0_30px_80px_-20px_rgba(0,0,0,0.8)] ring-1 ring-white/20"
      style={{ width: W + 18, height: H + 18 }}
    >
      <div className="relative rounded-[36px] overflow-hidden select-none" style={{ width: W, height: H }}>
        {isIos ? <IosBrowser classic={classic} /> : <AndroidBrowser />}

        <AnimatePresence>
          {beat.menu && isIos && (
            <PopMenu key="ios-menu" className="left-[95px] w-[150px] top-[272px] rounded-2xl py-0.5" origin="90% 130%">
              <MenuRow icon={Share} label="Compartilhar" height={36} />
              <MenuRow icon={Bookmark} label="Favoritos" height={36} />
              <MenuRow icon={Plus} label="Nova Aba" height={36} />
              <MenuRow icon={Copy} label="Todas as Abas" height={36} />
            </PopMenu>
          )}
          {beat.menu && !isIos && (
            <PopMenu key="and-menu" className="left-[78px] w-[172px] top-[45px] rounded-xl py-1" origin="92% 0%">
              <MenuRow icon={Plus} label="Nova guia" height={36} />
              <MenuRow icon={Clock} label="Histórico" height={36} />
              <MenuRow icon={Download} label="Downloads" height={36} />
              <MenuRow icon={Star} label="Favoritos" height={36} />
              <MenuRow icon={SquarePlus} label="Adicionar à tela inicial" height={36} />
              <MenuRow icon={Settings} label="Configurações" height={36} />
            </PopMenu>
          )}
          {beat.sheet && <ShareSheet key="sheet" scroll={beat.sheetScroll || 0} />}
          {beat.dialog && (isIos ? <IosDialog key="ios-dialog" withToggle={!classic} /> : <AndroidDialog key="and-dialog" />)}
          {beat.home && (
            <motion.div
              key="home"
              className="absolute inset-0"
              initial={{ opacity: 0, scale: 1.12 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.45, ease: [0.2, 0.7, 0.2, 1] }}
            >
              <HomeLayer showIcon={!!beat.icon} />
            </motion.div>
          )}
          {beat.app && <AppLayer key="app" name={name} />}
        </AnimatePresence>

        {/* Barra de status */}
        <div
          className={`absolute inset-x-0 top-0 h-8 px-6 flex items-center justify-between text-[11px] font-bold transition-colors ${
            beat.home && !beat.app ? "text-white" : "text-slate-900"
          }`}
        >
          <span>9:41</span>
          <span className="w-5 h-2.5 rounded-[3px] border border-current p-px">
            <span className="block h-full w-3/4 rounded-[1px] bg-current" />
          </span>
        </div>
        {isIos ? (
          <div className="absolute left-1/2 -translate-x-1/2 top-2 w-[72px] h-[20px] rounded-full bg-black" />
        ) : (
          <div className="absolute left-1/2 -translate-x-1/2 top-2.5 w-3 h-3 rounded-full bg-black" />
        )}

        {/* Destaque do botão certo */}
        <AnimatePresence>
          {beat.ring && (
            <motion.div
              key={beat.ring.join("-")}
              className="absolute border-[3px] border-amber-500"
              style={{
                left: beat.ring[0],
                top: beat.ring[1],
                width: beat.ring[2],
                height: beat.ring[3],
                borderRadius: beat.ring[4],
              }}
              initial={{ opacity: 0, scale: 1.5 }}
              animate={{ opacity: 1, scale: 1, boxShadow: ["0 0 0 0px rgba(245,158,11,0.5)", "0 0 0 9px rgba(245,158,11,0)"] }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.35, boxShadow: { duration: 1, repeat: Infinity } }}
            />
          )}
        </AnimatePresence>

        {/* Dedo */}
        <motion.div
          className="absolute left-0 top-0 z-10"
          initial={false}
          animate={{ x: beat.at?.[0] ?? 200, y: beat.at?.[1] ?? 440, opacity: beat.at ? 1 : 0 }}
          transition={{ x: { duration: 0.7, ease: [0.4, 0, 0.2, 1] }, y: { duration: 0.7, ease: [0.4, 0, 0.2, 1] }, opacity: { duration: 0.25 } }}
        >
          <AnimatePresence>
            {beat.tap && (
              <motion.span
                key="ripple"
                className="absolute -left-6 -top-6 w-12 h-12 rounded-full bg-amber-500/50"
                initial={{ scale: 0.3, opacity: 1 }}
                animate={{ scale: 1.6, opacity: 0 }}
                transition={{ duration: 0.45 }}
              />
            )}
          </AnimatePresence>
          <motion.span
            className="absolute -left-[15px] -top-[15px] w-[30px] h-[30px] rounded-full bg-slate-900/25 border-2 border-white shadow-lg"
            animate={{ scale: beat.tap ? 0.7 : 1 }}
            transition={{ duration: 0.15 }}
          />
        </motion.div>
      </div>
    </div>
  );
}

// ── Guia ────────────────────────────────────────────────────────
export function InstallAppGuide({ open, onClose }: { open: boolean; onClose: () => void }) {
  return <AnimatePresence>{open && <Guide onClose={onClose} />}</AnimatePresence>;
}

function Guide({ onClose }: { onClose: () => void }) {
  const { user, showToast } = useAuth();
  const { install } = useNativeInstall();
  const reducedMotion = useReducedMotion();

  const [platform, setPlatform] = useState<Platform>(devicePlatform);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(!reducedMotion);
  const [scale, setScale] = useState(1);

  const classic = platform === "ios" && !isNewSafari;
  const script = platform === "android" ? ANDROID : classic ? IOS_CLASSIC : IOS_NEW;
  const beat = script.beats[index];
  const step = beat.step;
  const isLast = step === script.steps.length - 1;

  const stepTimes = useMemo(
    () => script.steps.map((_, i) => script.beats.filter((b) => b.step === i).reduce((t, b) => t + b.ms, 0)),
    [script]
  );
  const elapsedInStep = script.beats.slice(0, index + 1).reduce((t, b) => (b.step === step ? t + b.ms : t), 0);

  useEffect(() => {
    if (!playing) return;
    const timer = setTimeout(() => setIndex((i) => (i + 1) % script.beats.length), beat.ms);
    return () => clearTimeout(timer);
  }, [playing, index, beat.ms, script]);

  // O celular desenhado ocupa a altura que sobrar na tela
  useEffect(() => {
    const fit = () => {
      const reserved = install || isUnsupportedBrowser ? 400 : 330;
      setScale(Math.min(1.1, Math.max(0.55, (window.innerHeight - reserved) / (H + 18))));
    };
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, [install]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const goToStep = (target: number) => {
    // Sem animação, mostra direto a cena com o botão destacado
    const found = script.beats.findIndex((b) => b.step === target && (playing || !!b.ring));
    setIndex(Math.max(0, found));
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      showToast("Link copiado!", "info");
    } catch {
      showToast("Copie o endereço na barra do navegador.", "info");
    }
  };

  const text =
    isLast && platform === "ios" && !isStandalone()
      ? user && isIOSDevice
        ? "Na primeira vez, entre com seu e-mail e senha. Depois é só tocar no ícone."
        : "Entre ou faça seu cadastro uma vez dentro do app salvo. Depois é só tocar no ícone."
      : script.steps[step].text;

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label="Como salvar o app no celular"
      className="fixed inset-0 z-[150] overflow-y-auto bg-[#081226] text-white"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
    >
      <div
        className="min-h-full max-w-md mx-auto px-5 flex flex-col items-center"
        style={{
          paddingTop: "max(0.75rem, env(safe-area-inset-top))",
          paddingBottom: "max(1rem, env(safe-area-inset-bottom))",
        }}
      >
        {/* Progresso + fechar */}
        <div className="w-full flex items-center gap-3">
          <div className="flex-1 flex gap-1.5">
            {script.steps.map((s, i) => (
              <button
                key={`${platform}-${i}`}
                onClick={() => goToStep(i)}
                aria-label={`Passo ${i + 1}: ${s.title}`}
                className="flex-1 py-4"
              >
                <span className="block h-1 rounded-full bg-white/20 overflow-hidden">
                  <motion.span
                    className="block h-full bg-amber-400"
                    initial={false}
                    animate={{ width: i < step ? "100%" : i > step ? "0%" : `${(elapsedInStep / stepTimes[i]) * 100}%` }}
                    transition={{ duration: i === step && playing ? beat.ms / 1000 : 0, ease: "linear" }}
                  />
                </span>
              </button>
            ))}
          </div>
          <button
            onClick={() => setPlaying((p) => !p)}
            aria-label={playing ? "Pausar" : "Reproduzir"}
            className="p-2 -mr-2"
          >
            {playing ? <Pause size={18} /> : <Play size={18} />}
          </button>
          <button onClick={onClose} aria-label="Fechar" className="p-2 -mr-2">
            <X size={20} />
          </button>
        </div>

        {/* iPhone / Android */}
        <div className="grid grid-cols-2 p-1 rounded-full bg-white/10 text-xs font-bold">
          {(["ios", "android"] as const).map((p) => (
            <button
              key={p}
              aria-pressed={platform === p}
              onClick={() => {
                setPlatform(p);
                setIndex(0);
              }}
              className={`px-5 py-2 rounded-full transition-colors ${platform === p ? "bg-white text-[#0B1933]" : "text-white/75"}`}
            >
              {p === "ios" ? "iPhone" : "Android"}
            </button>
          ))}
        </div>

        {isUnsupportedBrowser && (
          <button onClick={copyLink} className="mt-3 w-full rounded-2xl bg-amber-400 text-slate-950 px-4 py-3 text-left flex items-center gap-3">
            <Link2 size={18} className="shrink-0" />
            <span className="text-[13px] font-semibold leading-snug">
              Abra este link no {devicePlatform === "ios" ? "Safari" : "Chrome"} para conseguir salvar. Toque aqui para copiar.
            </span>
          </button>
        )}

        {/* Texto do passo */}
        <div className="h-[92px] mt-3 w-full flex items-center justify-center text-center" aria-live="polite">
          <AnimatePresence mode="wait">
            <motion.div
              key={`${platform}-${step}`}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
            >
              <h2 className="font-heading text-xl font-extrabold">
                {!isLast && <span className="text-amber-400">{step + 1}. </span>}
                {script.steps[step].title}
              </h2>
              <p className="text-sm text-slate-300 mt-1 leading-snug">{text}</p>
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Celular */}
        <div style={{ width: (W + 18) * scale, height: (H + 18) * scale }} className="shrink-0 my-2">
          <div style={{ transform: `scale(${scale})`, transformOrigin: "0 0" }}>
            <PhoneScene
              beat={beat}
              platform={platform}
              classic={classic}
              name={(user?.nome || "").split(" ")[0].slice(0, 12)}
            />
          </div>
        </div>

        <div className="w-full mt-auto pt-3 space-y-2.5">
          {platform === "android" && install && (
            <button
              onClick={async () => {
                if (await install()) onClose();
              }}
              className="w-full py-4 rounded-2xl bg-amber-400 text-slate-950 text-[15px] font-bold flex items-center justify-center gap-2"
            >
              <Download size={18} /> Instalar agora com um toque
            </button>
          )}
          <button
            onClick={() => (isLast ? onClose() : goToStep(step + 1))}
            className="w-full py-4 rounded-2xl bg-white/12 border border-white/15 text-[15px] font-bold"
          >
            {isLast ? "Entendi" : "Próximo passo"}
          </button>
        </div>
      </div>
    </motion.div>
  );
}
