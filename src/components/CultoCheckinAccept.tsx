import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { Award, CheckCircle2, AlertCircle, Loader2, Sparkles } from "lucide-react";
import { motion } from "motion/react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";

export function CultoCheckinAccept() {
  const { codigo } = useParams<{ codigo: string }>();
  const { refreshProfile } = useAuth();
  const [status, setStatus] = useState<"loading" | "success" | "error">("loading");
  const [message, setMessage] = useState("");
  const [titulo, setTitulo] = useState("");

  useEffect(() => {
    if (!codigo) {
      setStatus("error");
      setMessage("Código de culto inválido.");
      return;
    }

    supabase
      .rpc("claim_culto_qr", { p_codigo: codigo })
      .then(async ({ data, error }) => {
        if (error || !data?.success) {
          setStatus("error");
          setMessage(data?.message || error?.message || "Não foi possível validar o QR Code.");
        } else {
          setStatus("success");
          setTitulo(data.titulo || "Culto");
          setMessage(data.message || "Presença confirmada!");
          await refreshProfile();
        }
      });
  }, [codigo, refreshProfile]);

  return (
    <div className="min-h-dvh bg-ambient flex items-center justify-center px-4 py-10">
      <motion.div
        initial={{ opacity: 0, scale: 0.94 }}
        animate={{ opacity: 1, scale: 1 }}
        className="max-w-md w-full card-premium rounded-[2rem] p-8 text-center space-y-5"
      >
        {status === "loading" ? (
          <div className="py-8 flex flex-col items-center gap-3">
            <Loader2 size={32} className="animate-spin text-[#1B3B6B] dark:text-blue-400" />
            <p className="text-sm font-semibold text-slate-500">Validando sua presença no culto...</p>
          </div>
        ) : status === "success" ? (
          <>
            <div className="relative w-24 h-24 mx-auto">
              <div className="absolute inset-0 rounded-full bg-amber-400/25 blur-xl animate-pulse" />
              <div className="relative w-full h-full rounded-full btn-gold flex items-center justify-center shadow-xl">
                <Award size={44} />
              </div>
            </div>
            <div className="space-y-1.5">
              <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-xs font-bold">
                <CheckCircle2 size={13} /> Check-in Confirmado
              </span>
              <h1 className="font-heading text-2xl font-extrabold text-slate-900 dark:text-white pt-1">
                {titulo}
              </h1>
              <p className="text-sm text-slate-500 dark:text-slate-400">{message}</p>
            </div>
            <Link
              to="/"
              className="w-full py-3.5 rounded-2xl btn-premium text-sm font-bold inline-flex items-center justify-center gap-2"
            >
              <Sparkles size={16} /> Ir para o Início
            </Link>
          </>
        ) : (
          <>
            <div className="w-16 h-16 rounded-2xl bg-rose-500/15 text-rose-500 flex items-center justify-center mx-auto">
              <AlertCircle size={32} />
            </div>
            <h1 className="font-heading text-xl font-extrabold text-slate-900 dark:text-white">
              Não foi possível validar
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">{message}</p>
            <Link
              to="/"
              className="w-full py-3.5 rounded-2xl btn-premium text-sm font-bold inline-flex items-center justify-center"
            >
              Voltar ao Início
            </Link>
          </>
        )}
      </motion.div>
    </div>
  );
}
