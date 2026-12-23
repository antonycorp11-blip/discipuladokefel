import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Pencil,
  Search,
  SendHorizontal,
  Smartphone,
  UserPlus,
  Users,
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { useAuth } from "@/context/AuthContext";
import { supabase, type KefelCelula, type KefelProfile } from "@/lib/supabase";
import {
  loadCellNames,
  normalizeName,
  saveMemberSignup,
  type CadastroMembro,
  type NomeDaCelula,
} from "@/lib/memberSignup";
import { clearInvitedCell } from "@/lib/invite";
import { isMobileDevice, isStandalone, useNativeInstall } from "@/lib/pwa";
import { InstallAppGuide } from "./InstallAppGuide";

type TextStep = "nomeCompleto" | "nascimento" | "telefone" | "email" | "senha";
type YesNoStep = "batizado" | "cursao" | "ctl";
type Step =
  | "instalar"
  | "celula"
  | "nome"
  | TextStep
  | YesNoStep
  | "confirmar"
  | "emailEmUso"
  | "confirmarEmail"
  | "enviando";

interface Answers {
  celula: KefelCelula | null;
  escolhido: NomeDaCelula | null;
  nomeCompleto: string;
  nascimento: string; // dd/mm/aaaa
  batizado: boolean;
  cursao: boolean;
  ctl: boolean;
  telefone: string;
  email: string;
  senha: string;
}

interface Message {
  id: number;
  from: "bot" | "user";
  text: string;
}

const TEXT_STEPS: Step[] = ["nomeCompleto", "nascimento", "telefone", "email", "senha"];
const YES_NO_STEPS: Step[] = ["batizado", "cursao", "ctl"];
const ORDER: Step[] = [
  "celula",
  "nome",
  "nomeCompleto",
  "nascimento",
  "batizado",
  "cursao",
  "ctl",
  "telefone",
  "email",
  "senha",
  "confirmar",
];

const isTextStep = (s: Step | null): s is TextStep => !!s && TEXT_STEPS.includes(s);
const isYesNoStep = (s: Step | null): s is YesNoStep => !!s && YES_NO_STEPS.includes(s);
const firstName = (nome: string) => nome.trim().split(/\s+/)[0] || "";
const cleanSpaces = (s: string) => s.trim().replace(/\s+/g, " ");

function maskDate(val: string) {
  const d = val.replace(/\D/g, "").slice(0, 8);
  return [d.slice(0, 2), d.slice(2, 4), d.slice(4)].filter(Boolean).join("/");
}

function maskPhone(val: string) {
  const d = val.replace(/\D/g, "").slice(0, 11);
  if (d.length <= 2) return d;
  if (d.length <= 7) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

/** dd/mm/aaaa → aaaa-mm-dd, ou null se a data não existir */
function toIsoDate(val: string): string | null {
  const [d, m, y] = val.split("/").map(Number);
  if (!d || !m || !y || y < 1900) return null;
  const date = new Date(y, m - 1, d);
  if (date.getFullYear() !== y || date.getMonth() !== m - 1 || date.getDate() !== d) return null;
  if (date > new Date()) return null;
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

const INPUTS: Record<
  TextStep,
  { placeholder: string; type: string; inputMode?: "numeric" | "tel" | "email"; autoComplete: string }
> = {
  nomeCompleto: { placeholder: "Seu nome completo", type: "text", autoComplete: "name" },
  nascimento: { placeholder: "dd/mm/aaaa", type: "text", inputMode: "numeric", autoComplete: "off" },
  telefone: { placeholder: "(00) 00000-0000", type: "tel", inputMode: "tel", autoComplete: "tel-national" },
  email: { placeholder: "seuemail@exemplo.com", type: "email", inputMode: "email", autoComplete: "email" },
  senha: { placeholder: "Mínimo 6 caracteres", type: "password", autoComplete: "new-password" },
};

function validate(step: TextStep, value: string): string | null {
  const v = value.trim();
  switch (step) {
    case "nomeCompleto":
      return cleanSpaces(v).split(" ").length < 2 ? "Escreva seu nome e sobrenome 😉" : null;
    case "nascimento":
      return toIsoDate(v) ? null : "Confira a data: dia, mês e ano com 4 números. Ex.: 25/03/1998";
    case "telefone":
      return v.replace(/\D/g, "").length < 10 ? "Coloque o DDD e o número, ou toque em Pular." : null;
    case "email":
      return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) ? null : "Esse e-mail parece incompleto. Confira, por favor.";
    case "senha":
      return value.length < 6 ? "A senha precisa ter pelo menos 6 caracteres." : null;
  }
}

function questionFor(step: Step, a: Answers, editing: boolean): string[] {
  const nome = firstName(a.nomeCompleto || a.escolhido?.nome || "");
  switch (step) {
    case "celula":
      return [editing ? "Sem problema! Qual é a sua célula?" : "Pra começar, qual é a sua célula?"];
    case "nome":
      return ["Esses são os nomes que o líder já colocou no relatório. Toque no seu 👇"];
    case "nomeCompleto":
      return [
        a.escolhido && !editing
          ? `Achei você, ${firstName(a.escolhido.nome)}! 🙌 Complete seu nome inteiro:`
          : "Qual é o seu nome completo?",
      ];
    case "nascimento":
      return [`${editing ? "Qual" : `Prazer, ${nome}! Qual`} é a sua data de nascimento?`];
    case "batizado":
      return ["Você já é batizado(a) nas águas?"];
    case "cursao":
      return ["Já fez o Cursão?"];
    case "ctl":
      return ["E o CTL, já fez?"];
    case "telefone":
      return ["Qual é o seu WhatsApp? Se preferir, pode pular."];
    case "email":
      return [editing ? "Qual é o seu e-mail?" : "Falta pouco! Qual é o seu e-mail? Ele vai ser o seu login."];
    case "senha":
      return ["Agora crie uma senha."];
    case "confirmar":
      return [`Prontinho, ${nome}! Confira se está tudo certo:`];
    default:
      return [];
  }
}

export function SignupChat({
  existingUser,
  initialCellId,
  onLogin,
  onSkip,
  onExit,
}: {
  /** Usuário já logado que só precisa completar os dados (não pede e-mail nem senha) */
  existingUser?: KefelProfile;
  initialCellId?: string;
  onLogin?: (email?: string) => void;
  onSkip?: () => void;
  onExit?: () => void;
}) {
  const { register, refreshProfile, showToast } = useAuth();

  const [messages, setMessages] = useState<Message[]>([]);
  const [step, setStep] = useState<Step | null>(null);
  const [upcoming, setUpcoming] = useState<Step | null>(null); // próxima pergunta, durante o "digitando"
  const [editing, setEditing] = useState(false);
  const [answers, setAnswers] = useState<Answers>({
    celula: null,
    escolhido: null,
    nomeCompleto: "",
    nascimento: "",
    batizado: false,
    cursao: false,
    ctl: false,
    telefone: existingUser?.telefone ? maskPhone(existingUser.telefone) : "",
    email: "",
    senha: "",
  });

  const [input, setInput] = useState("");
  const [inputError, setInputError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [search, setSearch] = useState("");

  const [celulas, setCelulas] = useState<KefelCelula[] | null>(null);
  const [cellsError, setCellsError] = useState(false);
  const [names, setNames] = useState<NomeDaCelula[] | null>(null);
  const [namesError, setNamesError] = useState(false);
  const [showInstall, setShowInstall] = useState(false);
  const [triedInstall, setTriedInstall] = useState(false);
  const { install } = useNativeInstall();

  const nextId = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const inputRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const lastBotRef = useRef<HTMLDivElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);

  const push = useCallback((from: Message["from"], ...texts: string[]) => {
    const added = texts.map((text) => ({ id: nextId.current++, from, text }));
    setMessages((prev) => [...prev, ...added]);
  }, []);

  /** Mostra "digitando...", depois a pergunta e libera a resposta */
  const ask = useCallback(
    (next: Step, texts: string[], initialValue = "") => {
      clearTimeout(timer.current);
      setStep(null);
      setUpcoming(next);
      setInput(initialValue);
      setInputError(null);
      setSearch("");
      timer.current = setTimeout(() => {
        push("bot", ...texts);
        setUpcoming(null);
        setStep(next);
      }, 650);
    },
    [push]
  );

  const valueFor = (s: Step, a: Answers) => {
    if (s === "nomeCompleto") return a.nomeCompleto || a.escolhido?.nome || "";
    if (s === "nascimento" || s === "telefone" || s === "email") return a[s];
    return "";
  };

  const goTo = (next: Step, a: Answers, isEditing = editing, prefix: string[] = []) => {
    ask(next, [...prefix, ...questionFor(next, a, isEditing)], valueFor(next, a));
  };

  const advance = (from: Step, a: Answers) => {
    // Corrigindo uma resposta: volta direto para o resumo
    if (editing && from !== "celula" && from !== "nome") {
      setEditing(false);
      goTo("confirmar", a, false);
      return;
    }
    let next = ORDER[ORDER.indexOf(from) + 1];
    if (existingUser && next === "email") next = "confirmar";
    goTo(next, a);
  };

  // ── Carregamento ──────────────────────────────────────────────
  const loadCells = useCallback(async () => {
    setCellsError(false);
    const { data, error } = await supabase
      .from("kefel_celulas")
      .select("*, lider:lider_id(nome)")
      .order("nome");
    if (error) setCellsError(true);
    else setCelulas((data || []) as KefelCelula[]);
  }, []);

  useEffect(() => {
    loadCells();
  }, [loadCells]);

  // Primeira mensagem
  useEffect(() => {
    if (existingUser) {
      ask("celula", [
        `Paz, ${firstName(existingUser.nome)}! 👋 Vamos completar seu cadastro?`,
        "Qual é a sua célula?",
      ]);
    } else if (isMobileDevice && !isStandalone()) {
      // No iPhone o app salvo não aproveita o login do Safari. Por isso, no celular,
      // o cadastro só começa depois de salvar o app.
      ask("instalar", [
        "Paz! 👋 Que bom ter você no Kefel.",
        "Antes do cadastro, salve o app no seu celular. É rapidinho, e depois é só tocar no ícone: ele não pede login de novo.",
      ]);
    } else {
      ask("celula", ["Paz! 👋 Vou fazer seu cadastro no Kefel. Leva 1 minutinho.", "Qual é a sua célula?"]);
    }
    return () => clearTimeout(timer.current);
    // Só na abertura do chat
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** Depois de tentar salvar: o cadastro continua no app, aberto pelo ícone */
  const askToOpenApp = () => {
    const celula = celulas?.find((c) => c.id === initialCellId);
    setTriedInstall(true);
    ask("instalar", [
      `Salvou? Agora feche esta página e abra o Kefel pelo ícone novo na tela do celular.${
        celula ? ` Lá dentro, sua célula é a ${celula.nome.trim()}.` : ""
      } Te espero lá! 😉`,
    ]);
  };

  const saveApp = async () => {
    // Android com instalação em um toque; nos outros casos, mostra o passo a passo
    if (install) {
      if (await install()) askToOpenApp();
      else setTriedInstall(true);
    } else {
      setShowInstall(true);
    }
  };

  const fetchNames = async (cell: KefelCelula, a: Answers) => {
    clearTimeout(timer.current);
    setStep(null);
    setUpcoming("nome");
    setNames(null);
    setNamesError(false);
    try {
      const list = await loadCellNames(cell.id);
      setNames(list);
      if (list.length === 0) {
        goTo("nomeCompleto", a, editing, ["O líder ainda não colocou nomes nessa célula, mas não tem problema!"]);
      } else {
        goTo("nome", a);
      }
    } catch (err: any) {
      console.error("[Cadastro] Erro ao buscar nomes:", err?.message || err);
      setNamesError(true);
      ask("nome", ["Não consegui buscar os nomes dessa célula agora."]);
    }
  };

  // ── Respostas ─────────────────────────────────────────────────
  const pickCell = (cell: KefelCelula | null) => {
    const a = { ...answers, celula: cell, escolhido: null, nomeCompleto: "" };
    setAnswers(a);
    if (cell) {
      push("user", cell.nome);
      fetchNames(cell, a);
    } else {
      push("user", "Ainda não participo de uma célula");
      goTo("nomeCompleto", a, editing, ["Tudo bem! Depois você pode escolher uma no seu perfil."]);
    }
  };

  // Link enviado pelo líder já vem com a célula escolhida
  const autoPicked = useRef(false);
  useEffect(() => {
    if (step !== "celula" || autoPicked.current || !initialCellId || !celulas) return;
    autoPicked.current = true;
    const match = celulas.find((c) => c.id === initialCellId);
    if (match) pickCell(match);
  });

  const pickName = (item: NomeDaCelula | null) => {
    if (item?.ja_cadastrado) {
      push("user", item.nome);
      if (existingUser) {
        ask("nome", ["Esse nome já está ligado a outra conta. Se for você, fale com seu líder. Senão, escolha outro nome:"]);
      } else {
        ask("emailEmUso", [`${firstName(item.nome)}, você já tem cadastro! É só entrar com seu e-mail e senha.`]);
      }
      return;
    }
    const a = { ...answers, escolhido: item, nomeCompleto: "" };
    setAnswers(a);
    push("user", item ? item.nome : "Meu nome não está na lista");
    goTo("nomeCompleto", a);
  };

  const sendText = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!isTextStep(step)) return;
    const error = validate(step, input);
    if (error) {
      setInputError(error);
      return;
    }
    const value = step === "senha" ? input : cleanSpaces(input);
    const a = { ...answers, [step]: value };
    setAnswers(a);
    push("user", step === "senha" ? "•".repeat(Math.min(value.length, 10)) : value);
    advance(step, a);
  };

  const skipPhone = () => {
    const a = { ...answers, telefone: "" };
    setAnswers(a);
    push("user", "Pular");
    advance("telefone", a);
  };

  const answerYesNo = (value: boolean) => {
    if (!isYesNoStep(step)) return;
    const a = { ...answers, [step]: value };
    setAnswers(a);
    push("user", value ? "Sim" : "Ainda não");
    advance(step, a);
  };

  const edit = (target: Step) => {
    setEditing(true);
    goTo(target, answers, true);
  };

  const submit = async () => {
    const data_nascimento = toIsoDate(answers.nascimento);
    if (!data_nascimento) return edit("nascimento");

    const cadastro: CadastroMembro = {
      nome: answers.nomeCompleto,
      celula_id: answers.celula?.id || null,
      nome_relatorio: answers.escolhido?.nome || null,
      convite_id: answers.escolhido?.convite_id || null,
      data_nascimento,
      batizado: answers.batizado,
      cursao: answers.cursao,
      ctl: answers.ctl,
      telefone: answers.telefone.replace(/\D/g, "") || null,
    };

    push("user", "Está certo, concluir!");
    setStep("enviando");

    if (existingUser) {
      const error = await saveMemberSignup(cadastro);
      if (error) {
        console.error("[Cadastro] Erro ao salvar:", error);
        ask("confirmar", ["Não consegui salvar agora. Confira sua internet e tente de novo:"]);
        return;
      }
      showToast("Cadastro completo! Bem-vindo(a) ao Kefel.");
      await refreshProfile();
      onSkip?.();
      return;
    }

    // Lido pelo Layout: abre o passo a passo de salvar o app assim que a pessoa entra
    sessionStorage.setItem("kefel_show_install_guide", "1");
    const res = await register({ email: answers.email, password: answers.senha, cadastro });
    if (res.success) clearInvitedCell();
    if (res.success && !res.needsEmailConfirmation) return; // o app abre sozinho

    sessionStorage.removeItem("kefel_show_install_guide");
    if (res.needsEmailConfirmation) {
      ask("confirmarEmail", [
        `Cadastro feito! 🎉 Enviamos um link para ${answers.email}.`,
        "Toque nesse link para confirmar e depois entre com seu e-mail e senha.",
      ]);
    } else if (res.emailInUse) {
      ask("emailEmUso", ["Esse e-mail já tem cadastro. Quer entrar com ele ou usar outro?"]);
    } else {
      ask("confirmar", [res.message || "Algo deu errado. Vamos tentar de novo?"]);
    }
  };

  // ── Tela ──────────────────────────────────────────────────────
  // Encolhe junto com o teclado do celular (no iPhone, 100dvh ignora o teclado)
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const fit = () => {
      if (!rootRef.current) return;
      rootRef.current.style.height = `${vv.height}px`;
      rootRef.current.style.transform = `translateY(${vv.offsetTop}px)`;
    };
    const fitAndScroll = () => {
      fit();
      // Teclado aberto: mantém a última pergunta à vista
      const box = scrollRef.current;
      if (box && document.activeElement === inputRef.current) box.scrollTop = box.scrollHeight;
    };
    fit();
    vv.addEventListener("resize", fitAndScroll);
    vv.addEventListener("scroll", fit);
    return () => {
      vv.removeEventListener("resize", fitAndScroll);
      vv.removeEventListener("scroll", fit);
    };
  }, []);

  useEffect(() => {
    const showsList = step === "celula" || step === "nome" || step === "confirmar";
    const frame = requestAnimationFrame(() => {
      const box = scrollRef.current;
      if (!box) return;
      // Listas começam pela pergunta; o resto rola até o fim
      const top = showsList && lastBotRef.current ? lastBotRef.current.offsetTop - 12 : box.scrollHeight;
      box.scrollTo({ top, behavior: "smooth" });
    });
    if (isTextStep(step)) inputRef.current?.focus({ preventScroll: true });
    return () => cancelAnimationFrame(frame);
  }, [step, upcoming, messages.length]);

  const filteredNames = useMemo(() => {
    const q = normalizeName(search);
    return (names || []).filter((n) => !q || normalizeName(n.nome).includes(q));
  }, [names, search]);

  const activeOrder = existingUser ? ORDER.filter((s) => s !== "email" && s !== "senha") : ORDER;
  const current = step || upcoming;
  const position = current ? activeOrder.indexOf(current) : -1;
  const progress =
    current === "enviando" || current === "confirmarEmail"
      ? 100
      : editing
      ? 95
      : position < 0
      ? current === "emailEmUso"
        ? 95
        : 4
      : 4 + (position / (activeOrder.length - 1)) * 96;

  // O campo continua montado enquanto o bot "digita", para o teclado não fechar entre perguntas
  const composer = isTextStep(step) ? step : isTextStep(upcoming) ? upcoming : null;
  const lastBotId = [...messages].reverse().find((m) => m.from === "bot")?.id;

  const summary: Array<{ label: string; value: string; target: Step }> = [
    { label: "Célula", value: answers.celula?.nome || "Sem célula por enquanto", target: "celula" },
    { label: "Nome", value: answers.nomeCompleto, target: "nomeCompleto" },
    { label: "Nascimento", value: answers.nascimento, target: "nascimento" },
    { label: "Batizado(a)", value: answers.batizado ? "Sim" : "Ainda não", target: "batizado" },
    { label: "Cursão", value: answers.cursao ? "Sim" : "Ainda não", target: "cursao" },
    { label: "CTL", value: answers.ctl ? "Sim" : "Ainda não", target: "ctl" },
    { label: "WhatsApp", value: answers.telefone || "Não informado", target: "telefone" },
    ...(existingUser ? [] : [{ label: "E-mail", value: answers.email, target: "email" as Step }]),
  ];

  const cardClass =
    "w-full text-left rounded-2xl bg-white dark:bg-white/[0.06] border border-slate-200/80 dark:border-white/10 active:scale-[0.99] transition-transform";
  const linkClass = "w-full py-3 text-[13px] font-semibold text-[#1B3B6B] dark:text-blue-300";

  return (
    <>
    <div ref={rootRef} className="fixed inset-x-0 top-0 h-dvh bg-ambient flex flex-col">
      {/* Cabeçalho */}
      <header className="shrink-0 pt-safe bg-white/80 dark:bg-[#080D1C]/85 backdrop-blur-xl border-b border-slate-200/70 dark:border-white/10">
        <div className="max-w-lg mx-auto h-16 px-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-full hero-celestial p-1.5 shrink-0">
            <img src="/logo-mark.png" alt="" className="w-full h-full object-contain" />
          </div>
          <div className="flex-1 min-w-0">
            <h1 className="font-heading text-[15px] font-extrabold text-slate-900 dark:text-white leading-tight">
              Kefel Discipulado
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {upcoming ? "digitando..." : "Seu cadastro"}
            </p>
          </div>
          {existingUser ? (
            <div className="flex items-center">
              <button onClick={onSkip} className="px-2.5 py-2 text-xs font-bold text-slate-500 dark:text-slate-400">
                Depois
              </button>
              <button onClick={onExit} className="px-2.5 py-2 text-xs font-bold text-rose-500">
                Sair
              </button>
            </div>
          ) : (
            <button
              onClick={() => onLogin?.()}
              className="px-3.5 py-2 rounded-full text-xs font-bold bg-[#1B3B6B]/10 dark:bg-white/10 text-[#1B3B6B] dark:text-white"
            >
              Já tenho conta
            </button>
          )}
        </div>
        <div
          role="progressbar"
          aria-label="Progresso do cadastro"
          aria-valuenow={Math.round(progress)}
          aria-valuemin={0}
          aria-valuemax={100}
          className="h-[3px] bg-slate-200/60 dark:bg-white/5"
        >
          <motion.div
            className="h-full bg-amber-500 rounded-r-full"
            animate={{ width: `${progress}%` }}
            transition={{ type: "spring", stiffness: 120, damping: 24 }}
          />
        </div>
      </header>

      {/* Conversa */}
      <div ref={scrollRef} className="relative flex-1 overflow-y-auto overscroll-contain">
        <div className="max-w-lg mx-auto px-4 py-5 space-y-2.5" aria-live="polite">
          {messages.map((m) => (
            <motion.div
              key={m.id}
              ref={m.id === lastBotId ? lastBotRef : undefined}
              initial={{ opacity: 0, y: 10, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ type: "spring", stiffness: 420, damping: 32 }}
              className={`flex ${m.from === "user" ? "justify-end" : "justify-start"}`}
            >
              <p
                className={`max-w-[84%] px-4 py-2.5 text-[15px] leading-snug break-words ${
                  m.from === "user"
                    ? "rounded-2xl rounded-br-md btn-premium font-medium"
                    : "rounded-2xl rounded-bl-md bg-white dark:bg-[#16203A] text-slate-800 dark:text-slate-100 shadow-sm border border-slate-200/60 dark:border-white/5"
                }`}
              >
                {m.text}
              </p>
            </motion.div>
          ))}

          {(upcoming || step === "enviando") && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex">
              <div className="px-4 py-3.5 rounded-2xl rounded-bl-md bg-white dark:bg-[#16203A] shadow-sm flex gap-1.5">
                {[0, 1, 2].map((i) => (
                  <motion.span
                    key={i}
                    className="w-2 h-2 rounded-full bg-slate-400"
                    animate={{ y: [0, -4, 0], opacity: [0.4, 1, 0.4] }}
                    transition={{ duration: 0.9, repeat: Infinity, delay: i * 0.15 }}
                  />
                ))}
              </div>
            </motion.div>
          )}

          <AnimatePresence mode="wait">
            {step === "celula" && (
              <motion.div key="celula" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="pt-2 space-y-2">
                {cellsError ? (
                  <button onClick={loadCells} className={`${cardClass} p-4 text-sm font-bold text-center`}>
                    Não carregou. Tocar para tentar de novo
                  </button>
                ) : !celulas ? (
                  <Loader2 className="animate-spin mx-auto my-6 text-[#1B3B6B] dark:text-blue-400" />
                ) : (
                  celulas.map((cell) => (
                    <button key={cell.id} onClick={() => pickCell(cell)} className={`${cardClass} p-3 flex items-center gap-3.5`}>
                      <div className="w-12 h-12 rounded-xl bg-[#1B3B6B]/10 dark:bg-blue-500/15 flex items-center justify-center overflow-hidden shrink-0">
                        {cell.imagem_url ? (
                          <img src={cell.imagem_url} alt="" className="w-full h-full object-cover" />
                        ) : (
                          <Users size={19} className="text-[#1B3B6B] dark:text-blue-300" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-[15px] font-bold text-slate-900 dark:text-white truncate">{cell.nome}</p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                          {[cell.dia_semana, cell.lider?.nome && `Líder ${firstName(cell.lider.nome)}`]
                            .filter(Boolean)
                            .join(", ")}
                        </p>
                      </div>
                      <ArrowRight size={16} className="text-slate-400 shrink-0" />
                    </button>
                  ))
                )}
                <button onClick={() => pickCell(null)} className={linkClass}>
                  Ainda não participo de uma célula
                </button>
              </motion.div>
            )}

            {step === "nome" && (
              <motion.div key="nome" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="pt-2 space-y-2">
                {namesError ? (
                  <button
                    onClick={() => answers.celula && fetchNames(answers.celula, answers)}
                    className={`${cardClass} p-4 text-sm font-bold text-center`}
                  >
                    Tentar de novo
                  </button>
                ) : (
                  <>
                    {(names?.length || 0) > 10 && (
                      <div className="relative">
                        <Search size={17} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                          value={search}
                          onChange={(e) => setSearch(e.target.value)}
                          placeholder="Procurar meu nome"
                          aria-label="Procurar meu nome"
                          className="w-full pl-11 pr-4 py-3 rounded-2xl input-premium text-base text-slate-900 dark:text-white"
                        />
                      </div>
                    )}
                    {filteredNames.map((n) => (
                      <button
                        key={n.convite_id || n.nome}
                        onClick={() => pickName(n)}
                        className={`${cardClass} px-3 py-2.5 flex items-center gap-3 ${n.ja_cadastrado ? "opacity-60" : ""}`}
                      >
                        <span className="w-9 h-9 rounded-full bg-[#1B3B6B]/10 dark:bg-blue-500/20 text-[#1B3B6B] dark:text-blue-200 flex items-center justify-center text-sm font-bold shrink-0">
                          {n.nome.charAt(0).toUpperCase()}
                        </span>
                        <span className="flex-1 min-w-0 text-[15px] font-bold text-slate-900 dark:text-white truncate">
                          {n.nome}
                        </span>
                        {n.ja_cadastrado ? (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300 shrink-0">
                            <CheckCircle2 size={14} /> Já no app
                          </span>
                        ) : (
                          <ArrowRight size={16} className="text-slate-400 shrink-0" />
                        )}
                      </button>
                    ))}
                  </>
                )}
                <button onClick={() => pickName(null)} className={`${linkClass} inline-flex items-center justify-center gap-2`}>
                  <UserPlus size={15} /> Meu nome não está na lista
                </button>
              </motion.div>
            )}

            {step === "confirmar" && (
              <motion.div
                key="confirmar"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                className="mt-2 rounded-2xl bg-white dark:bg-white/[0.06] border border-slate-200/80 dark:border-white/10 divide-y divide-slate-100 dark:divide-white/5"
              >
                {summary.map((row) => (
                  <button
                    key={row.label}
                    onClick={() => edit(row.target)}
                    aria-label={`Corrigir ${row.label}`}
                    className="w-full px-4 py-2.5 flex items-center gap-3 text-left"
                  >
                    <span className="w-24 shrink-0 text-xs text-slate-500 dark:text-slate-400">{row.label}</span>
                    <span className="flex-1 min-w-0 text-sm font-bold text-slate-900 dark:text-white break-words">{row.value}</span>
                    <Pencil size={14} className="text-slate-400 shrink-0" />
                  </button>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Área de resposta */}
      <div className="shrink-0">
        <div className="max-w-lg mx-auto px-4 pt-2 pb-[max(1rem,env(safe-area-inset-bottom))]">
          {composer && (
            <form onSubmit={sendText} className="space-y-2">
              {inputError && (
                <p role="alert" className="px-2 text-[13px] font-semibold text-rose-600 dark:text-rose-300">
                  {inputError}
                </p>
              )}
              {/* Faz o celular guardar o e-mail junto com a senha */}
              {composer === "senha" && (
                <input type="email" name="username" autoComplete="username" value={answers.email} readOnly hidden />
              )}
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <input
                    ref={inputRef}
                    name={composer === "senha" ? "password" : composer}
                    aria-label={INPUTS[composer].placeholder}
                    type={composer === "senha" && showPassword ? "text" : INPUTS[composer].type}
                    inputMode={INPUTS[composer].inputMode}
                    autoComplete={INPUTS[composer].autoComplete}
                    autoCapitalize={composer === "nomeCompleto" ? "words" : "none"}
                    enterKeyHint="send"
                    placeholder={INPUTS[composer].placeholder}
                    value={input}
                    onChange={(e) => {
                      const v = e.target.value;
                      setInputError(null);
                      setInput(composer === "nascimento" ? maskDate(v) : composer === "telefone" ? maskPhone(v) : v);
                    }}
                    className={`w-full h-13 pl-5 rounded-full input-premium text-base text-slate-900 dark:text-white ${
                      composer === "senha" ? "pr-12" : "pr-5"
                    }`}
                  />
                  {composer === "senha" && (
                    <button
                      type="button"
                      onClick={() => setShowPassword((s) => !s)}
                      aria-label={showPassword ? "Esconder senha" : "Mostrar senha"}
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-2.5 text-slate-400"
                    >
                      {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  )}
                </div>
                <button
                  type="submit"
                  disabled={!step || !input.trim()}
                  aria-label="Enviar"
                  className="w-13 h-13 rounded-full btn-premium flex items-center justify-center shrink-0 disabled:opacity-40"
                >
                  <SendHorizontal size={20} />
                </button>
              </div>
              {composer === "telefone" && (
                <button type="button" onClick={skipPhone} disabled={!step} className="w-full py-2 text-[13px] font-semibold text-slate-500 dark:text-slate-400">
                  Pular
                </button>
              )}
              {step === "nomeCompleto" && answers.escolhido && !editing && (
                <button
                  type="button"
                  onClick={() => {
                    push("user", "Não sou eu, voltar para a lista");
                    goTo("nome", answers);
                  }}
                  className="w-full py-2 text-[13px] font-semibold text-slate-500 dark:text-slate-400"
                >
                  Não sou eu, voltar para a lista
                </button>
              )}
            </form>
          )}

          {isYesNoStep(step) && (
            <motion.div key={step} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="grid grid-cols-2 gap-2.5">
              <button onClick={() => answerYesNo(true)} className="py-4 rounded-2xl btn-premium text-[15px] font-bold">
                Sim
              </button>
              <button
                onClick={() => answerYesNo(false)}
                className="py-4 rounded-2xl bg-white dark:bg-white/10 border border-slate-200 dark:border-white/10 text-[15px] font-bold text-slate-700 dark:text-slate-100"
              >
                Ainda não
              </button>
            </motion.div>
          )}

          {step === "instalar" && (
            <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
              <button
                onClick={saveApp}
                className="w-full py-4 rounded-2xl btn-premium text-[15px] font-bold flex items-center justify-center gap-2"
              >
                <Smartphone size={18} /> {triedInstall ? "Ver de novo como salvar" : "Salvar o app"}
              </button>
              {/* Só aparece depois de tentar, para ninguém ficar travado num celular que não salva */}
              {triedInstall && (
                <button
                  onClick={() => {
                    push("user", "Não consegui salvar");
                    goTo("celula", answers, false, ["Sem problema, vamos fazer por aqui."]);
                  }}
                  className={linkClass}
                >
                  Não consegui salvar
                </button>
              )}
            </motion.div>
          )}

          {step === "confirmar" && (
            <motion.button
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              onClick={submit}
              className="w-full py-4 rounded-2xl btn-premium text-[15px] font-bold flex items-center justify-center gap-2"
            >
              <CheckCircle2 size={18} /> Está certo, concluir!
            </motion.button>
          )}

          {(step === "emailEmUso" || step === "confirmarEmail") && (
            <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
              <button onClick={() => onLogin?.(answers.email)} className="w-full py-4 rounded-2xl btn-premium text-[15px] font-bold">
                Entrar na minha conta
              </button>
              {step === "emailEmUso" && (
                <button
                  onClick={() => {
                    if (answers.email) edit("email");
                    else goTo("nome", answers);
                  }}
                  className={linkClass}
                >
                  {answers.email ? "Usar outro e-mail" : "Não sou eu, voltar para a lista"}
                </button>
              )}
            </motion.div>
          )}
        </div>
      </div>
    </div>

      {/* Fora do container acima, que é redimensionado com o teclado */}
      <InstallAppGuide
        open={showInstall}
        onClose={() => {
          setShowInstall(false);
          if (step === "instalar") askToOpenApp();
        }}
      />
    </>
  );
}
