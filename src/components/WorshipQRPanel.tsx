import React, { useState, useEffect, useCallback } from "react";
import { QRCodeSVG } from "qrcode.react";
import { QrCode, Maximize2, X, Copy, CopyCheck, Plus, Loader2, Users, PowerOff } from "lucide-react";
import { supabase, type KefelCultoCheckin } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";

function genCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "CULTO-";
  const arr = new Uint8Array(6);
  crypto.getRandomValues(arr);
  for (let i = 0; i < arr.length; i++) out += chars[arr[i] % chars.length];
  return out;
}

export function WorshipQRPanel() {
  const { user, showToast } = useAuth();
  const [checkins, setCheckins] = useState<Array<KefelCultoCheckin & { count: number }>>([]);
  const [loading, setLoading] = useState(true);
  const [titulo, setTitulo] = useState("Culto da Família — Domingo");
  const [hoursValid, setHoursValid] = useState(6);
  const [creating, setCreating] = useState(false);

  const [projectorSession, setProjectorSession] = useState<(KefelCultoCheckin & { count: number }) | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const loadCheckins = useCallback(async () => {
    const [chkRes, presRes] = await Promise.all([
      supabase.from("kefel_culto_checkins").select("*").order("created_at", { ascending: false }).limit(12),
      supabase.from("kefel_culto_presencas").select("checkin_id"),
    ]);

    const counts: Record<string, number> = {};
    (presRes.data || []).forEach((p: any) => {
      counts[p.checkin_id] = (counts[p.checkin_id] || 0) + 1;
    });

    const list = ((chkRes.data || []) as KefelCultoCheckin[]).map((c) => ({
      ...c,
      count: counts[c.id] || 0,
    }));

    setCheckins(list);
    setProjectorSession((prev) => (prev ? list.find((x) => x.id === prev.id) || prev : null));
    setLoading(false);
  }, []);

  useEffect(() => {
    loadCheckins();
  }, [loadCheckins]);

  // Contador ao vivo no telão!
  useEffect(() => {
    const ch = supabase
      .channel("worship-qr-live")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "kefel_culto_presencas" }, () => {
        loadCheckins();
      })
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [loadCheckins]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !titulo.trim() || creating) return;
    setCreating(true);
    const expiraEm = new Date(Date.now() + hoursValid * 3600 * 1000).toISOString();
    const { data, error } = await supabase
      .from("kefel_culto_checkins")
      .insert({
        codigo: genCode(),
        titulo: titulo.trim(),
        ativo: true,
        expira_em: expiraEm,
        criado_por: user.id,
      })
      .select("*")
      .single();

    if (!error && data) {
      showToast("QR Code do Culto gerado! Abra no telão.");
      await loadCheckins();
      setProjectorSession({ ...(data as KefelCultoCheckin), count: 0 });
    } else {
      showToast("Erro ao gerar QR Code.", "error");
    }
    setCreating(false);
  };

  const handleCloseSession = async (id: string) => {
    await supabase.from("kefel_culto_checkins").update({ ativo: false }).eq("id", id);
    showToast("QR Code encerrado.", "info");
    loadCheckins();
  };

  const getUrl = (codigo: string) => `${window.location.origin}/checkin-culto/${codigo}`;

  return (
    <div className="space-y-6">
      <form onSubmit={handleCreate} className="card-premium rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl btn-gold flex items-center justify-center shrink-0">
            <QrCode size={19} />
          </div>
          <div>
            <h2 className="font-heading text-base font-extrabold text-slate-900 dark:text-white">
              Check-in do Culto por QR Code
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Gere um QR Code para projetar no telão — os membros escaneiam e ganham o selo na hora!
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
          <input
            required
            value={titulo}
            onChange={(e) => setTitulo(e.target.value)}
            placeholder="Nome do culto (ex: Culto da Família)"
            className="sm:col-span-7 px-3.5 py-2.5 rounded-xl input-premium text-sm text-slate-900 dark:text-white"
          />
          <select
            value={hoursValid}
            onChange={(e) => setHoursValid(Number(e.target.value))}
            className="sm:col-span-3 px-3.5 py-2.5 rounded-xl input-premium text-sm text-slate-900 dark:text-white"
          >
            <option value={4}>Válido por 4h</option>
            <option value={8}>Válido por 8h</option>
            <option value={24}>Válido por 24h</option>
          </select>
          <button
            type="submit"
            disabled={creating}
            className="sm:col-span-2 py-2.5 px-4 rounded-xl btn-premium text-xs font-bold inline-flex items-center justify-center gap-1.5"
          >
            {creating ? <Loader2 size={15} className="animate-spin" /> : <Plus size={15} />}
            <span>Gerar</span>
          </button>
        </div>
      </form>

      {loading ? (
        <div className="py-10 flex justify-center">
          <Loader2 className="animate-spin text-[#1B3B6B]" />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {checkins.map((c) => {
            const expired = !c.ativo || (c.expira_em && new Date(c.expira_em) < new Date());
            return (
              <div key={c.id} className="card-premium rounded-3xl p-5 flex items-center gap-4">
                <div className="p-2.5 rounded-2xl bg-white shadow-sm shrink-0">
                  <QRCodeSVG value={getUrl(c.codigo)} size={82} fgColor="#0F2547" />
                </div>
                <div className="flex-1 min-w-0 space-y-2">
                  <div>
                    <p className="font-heading text-sm font-extrabold text-slate-900 dark:text-white truncate">
                      {c.titulo}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2 mt-0.5">
                      <span className="inline-flex items-center gap-1 font-bold text-[#1B3B6B] dark:text-blue-400">
                        <Users size={12} /> {c.count} check-ins
                      </span>
                      <span>·</span>
                      <span className={expired ? "text-rose-500" : "text-emerald-600 dark:text-emerald-400 font-semibold"}>
                        {expired ? "Encerrado" : "Ativo"}
                      </span>
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {!expired && (
                      <button
                        onClick={() => setProjectorSession(c)}
                        className="px-3 py-1.5 rounded-xl btn-premium text-[11px] font-bold inline-flex items-center gap-1"
                      >
                        <Maximize2 size={12} /> Telão
                      </button>
                    )}
                    <button
                      onClick={() => {
                        navigator.clipboard.writeText(getUrl(c.codigo));
                        setCopiedId(c.id);
                        showToast("Link de check-in copiado!", "info");
                        setTimeout(() => setCopiedId(null), 2000);
                      }}
                      className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200 text-[11px] font-bold inline-flex items-center gap-1"
                    >
                      {copiedId === c.id ? <CopyCheck size={12} className="text-emerald-500" /> : <Copy size={12} />}
                      Link
                    </button>
                    {!expired && (
                      <button
                        onClick={() => handleCloseSession(c.id)}
                        className="p-1.5 rounded-xl bg-rose-500/10 text-rose-500"
                        title="Encerrar check-in"
                      >
                        <PowerOff size={13} />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modo Telão (Full-Screen Projector View) */}
      {projectorSession && (
        <div className="fixed inset-0 z-[200] hero-celestial flex flex-col items-center justify-center p-6 text-white text-center">
          <button
            onClick={() => setProjectorSession(null)}
            className="absolute top-6 right-6 p-3 rounded-full bg-white/15 hover:bg-white/25 text-white"
          >
            <X size={22} />
          </button>

          <img src="/logo.png" alt="Kefel" className="w-16 h-16 object-contain brightness-0 invert mb-4" />
          <p className="text-xs font-bold uppercase tracking-[0.25em] text-amber-300">
            Aponte a câmera do celular
          </p>
          <h2 className="font-heading text-3xl sm:text-5xl font-extrabold mt-2">
            {projectorSession.titulo}
          </h2>
          <p className="text-sm sm:text-base text-blue-100 mt-2 max-w-md">
            Escaneie o QR Code abaixo para confirmar sua presença e resgatar o selo do culto no app Kefel!
          </p>

          <div className="mt-8 p-6 rounded-[2.5rem] bg-white shadow-2xl">
            <QRCodeSVG
              value={getUrl(projectorSession.codigo)}
              size={270}
              fgColor="#0B1933"
              level="M"
            />
          </div>

          <div className="mt-7 inline-flex items-center gap-2.5 px-6 py-3 rounded-full bg-white/12 border border-white/20 backdrop-blur-md">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
            <span className="font-heading text-lg font-extrabold tabular-nums">
              {projectorSession.count}
            </span>
            <span className="text-sm text-blue-100">presenças confirmadas ao vivo</span>
          </div>
        </div>
      )}
    </div>
  );
}
