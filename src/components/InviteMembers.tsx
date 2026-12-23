import { useEffect, useState } from "react";
import { Check, ChevronRight, Copy, Loader2, MessageCircle, UserPlus, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useAuth } from "@/context/AuthContext";
import { loadInvitableCells, shareSignupOnWhatsApp, signupLink } from "@/lib/invite";
import type { KefelCelula } from "@/lib/supabase";

/** Atalho da Home para o master e os líderes mandarem o link de cadastro */
export function InviteMembers() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);

  if (user?.role !== "master" && user?.role !== "lider") return null;

  return (
    <div>
      <button
        onClick={() => setOpen(true)}
        className="w-full card-premium rounded-3xl p-4 sm:p-5 flex items-center gap-4 text-left"
      >
        <span className="w-12 h-12 rounded-2xl btn-premium flex items-center justify-center shrink-0">
          <UserPlus size={21} />
        </span>
        <span className="flex-1 min-w-0">
          <span className="block font-heading text-[15px] font-extrabold text-slate-900 dark:text-white">
            Convidar membros
          </span>
          <span className="block text-[13px] text-slate-500 dark:text-slate-400">
            Mande o link de cadastro pelo WhatsApp
          </span>
        </span>
        <ChevronRight size={18} className="text-slate-400 shrink-0" />
      </button>
      <AnimatePresence>{open && <InviteSheet onClose={() => setOpen(false)} />}</AnimatePresence>
    </div>
  );
}

function InviteSheet({ onClose }: { onClose: () => void }) {
  const { user, showToast } = useAuth();
  const isMaster = user?.role === "master";
  const [celulas, setCelulas] = useState<KefelCelula[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [selectedId, setSelectedId] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!user) return;
    loadInvitableCells(user)
      .then((list) => {
        setCelulas(list);
        // O líder quase sempre convida para a própria célula
        if (!isMaster && list[0]) setSelectedId(list[0].id);
      })
      .catch(() => setFailed(true));
    // Só ao abrir
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const selected = celulas?.find((c) => c.id === selectedId) || null;
  const options = [
    ...(isMaster || celulas?.length === 0 ? [{ id: "", nome: "Todas as células", detail: "Cada pessoa escolhe a sua" }] : []),
    ...(celulas || []).map((c) => ({ id: c.id, nome: c.nome, detail: c.dia_semana })),
  ];

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(signupLink(selected?.id));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      showToast("Não consegui copiar. Use o botão do WhatsApp.", "error");
    }
  };

  return (
    <motion.div
      className="fixed inset-0 z-[120] bg-slate-950/60 flex items-end sm:items-center justify-center"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
    >
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-label="Convidar membros"
        onClick={(e) => e.stopPropagation()}
        initial={{ y: 60 }}
        animate={{ y: 0 }}
        exit={{ y: 60 }}
        transition={{ type: "spring", stiffness: 380, damping: 34 }}
        className="w-full sm:max-w-md max-h-[88dvh] flex flex-col rounded-t-[2rem] sm:rounded-[2rem] bg-white dark:bg-[#101A30] pb-[env(safe-area-inset-bottom)]"
      >
        <div className="px-5 pt-5 flex items-start gap-3">
          <div className="flex-1">
            <h2 className="font-heading text-lg font-extrabold text-slate-900 dark:text-white">Convidar membros</h2>
            <p className="text-[13px] text-slate-500 dark:text-slate-400 mt-0.5">
              O link já abre na célula escolhida, com os nomes do relatório.
            </p>
          </div>
          <button onClick={onClose} aria-label="Fechar" className="p-2 -mr-2 -mt-1 text-slate-400">
            <X size={20} />
          </button>
        </div>

        <div role="radiogroup" aria-label="Célula" className="flex-1 overflow-y-auto px-5 py-4 space-y-2">
          {failed ? (
            <p className="py-6 text-center text-sm text-slate-500">Sem conexão. Feche e tente de novo.</p>
          ) : !celulas ? (
            <Loader2 className="animate-spin mx-auto my-8 text-[#1B3B6B] dark:text-blue-400" />
          ) : (
            options.map((o) => {
              const active = o.id === selectedId;
              return (
                <button
                  key={o.id || "todas"}
                  role="radio"
                  aria-checked={active}
                  onClick={() => setSelectedId(o.id)}
                  className={`w-full px-4 py-3 rounded-2xl border flex items-center gap-3 text-left ${
                    active
                      ? "border-[#1B3B6B] dark:border-blue-400 bg-[#1B3B6B]/5 dark:bg-blue-400/10"
                      : "border-slate-200 dark:border-white/10"
                  }`}
                >
                  <span className="flex-1 min-w-0">
                    <span className="block text-[15px] font-bold text-slate-900 dark:text-white truncate">{o.nome}</span>
                    <span className="block text-xs text-slate-500 dark:text-slate-400">{o.detail}</span>
                  </span>
                  {active && <Check size={18} className="text-[#1B3B6B] dark:text-blue-300 shrink-0" />}
                </button>
              );
            })
          )}
        </div>

        <div className="px-5 pt-1 pb-5 space-y-2">
          <button
            disabled={!celulas}
            onClick={() => shareSignupOnWhatsApp(selected)}
            className="w-full py-4 rounded-2xl bg-emerald-700 hover:bg-emerald-800 text-white text-[15px] font-bold flex items-center justify-center gap-2 disabled:opacity-50"
          >
            <MessageCircle size={18} /> Enviar no WhatsApp
          </button>
          <button
            disabled={!celulas}
            onClick={copy}
            className="w-full py-3 text-sm font-bold text-[#1B3B6B] dark:text-blue-300 flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {copied ? <Check size={16} /> : <Copy size={16} />} {copied ? "Link copiado" : "Copiar link"}
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}
