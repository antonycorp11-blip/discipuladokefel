import { useState, useEffect, useRef } from "react";
import { X, Download, Share2, Sparkles, Loader2 } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

interface StoryTheme {
  id: string;
  label: string;
  bg1: string;
  bg2: string;
  glow: string;
  text: string;
  accent: string;
  muted: string;
}

const THEMES: StoryTheme[] = [
  {
    id: "celestial",
    label: "Safira",
    bg1: "#08142B",
    bg2: "#1B3B6B",
    glow: "rgba(251, 191, 36, 0.28)",
    text: "#FFFFFF",
    accent: "#FCD34D",
    muted: "rgba(255,255,255,0.65)",
  },
  {
    id: "obsidian",
    label: "Ouro",
    bg1: "#09090B",
    bg2: "#1C1917",
    glow: "rgba(245, 158, 11, 0.30)",
    text: "#FAFAF9",
    accent: "#F59E0B",
    muted: "rgba(250,250,249,0.55)",
  },
  {
    id: "aurora",
    label: "Aurora",
    bg1: "#1E1B4B",
    bg2: "#312E81",
    glow: "rgba(192, 132, 252, 0.32)",
    text: "#FFFFFF",
    accent: "#E9D5FF",
    muted: "rgba(255,255,255,0.65)",
  },
  {
    id: "ivory",
    label: "Marfim",
    bg1: "#FAF7F2",
    bg2: "#EFE8DC",
    glow: "rgba(217, 119, 6, 0.16)",
    text: "#18181B",
    accent: "#1B3B6B",
    muted: "rgba(24,24,27,0.55)",
  },
];

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = "";

  for (const w of words) {
    const test = current ? `${current} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = w;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines;
}

export function VerseStoryGenerator({
  open,
  onClose,
  verseText,
  reference,
  versionLabel,
}: {
  open: boolean;
  onClose: () => void;
  verseText: string;
  reference: string;
  versionLabel?: string;
}) {
  const [theme, setTheme] = useState<StoryTheme>(THEMES[0]);
  const [exporting, setExporting] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!open || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const W = 1080;
    const H = 1920;
    canvas.width = W;
    canvas.height = H;

    // 1. Background gradient
    const grad = ctx.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, theme.bg1);
    grad.addColorStop(1, theme.bg2);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // 2. Ambient radial glows
    const g1 = ctx.createRadialGradient(W * 0.82, H * 0.16, 20, W * 0.82, H * 0.16, 620);
    g1.addColorStop(0, theme.glow);
    g1.addColorStop(1, "transparent");
    ctx.fillStyle = g1;
    ctx.fillRect(0, 0, W, H);

    const g2 = ctx.createRadialGradient(W * 0.18, H * 0.84, 20, W * 0.18, H * 0.84, 580);
    g2.addColorStop(0, theme.glow);
    g2.addColorStop(1, "transparent");
    ctx.fillStyle = g2;
    ctx.fillRect(0, 0, W, H);

    // 3. Subtle editorial border frame
    ctx.strokeStyle = theme.id === "ivory" ? "rgba(27,59,107,0.16)" : "rgba(255,255,255,0.14)";
    ctx.lineWidth = 2;
    ctx.strokeRect(72, 72, W - 144, H - 144);

    // 4. Top badge
    ctx.fillStyle = theme.accent;
    ctx.font = "700 26px 'Plus Jakarta Sans', sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("PALAVRA DO DIA", W / 2, 230);

    // Decorative quote mark
    ctx.fillStyle = theme.accent;
    ctx.globalAlpha = 0.35;
    ctx.font = "700 180px 'Playfair Display', Georgia, serif";
    ctx.fillText("“", W / 2, 460);
    ctx.globalAlpha = 1;

    // 5. Scripture text (auto-fit font size)
    const cleanText = verseText.trim();
    const fontSize = cleanText.length > 260 ? 44 : cleanText.length > 150 ? 52 : 62;
    const lineHeight = Math.round(fontSize * 1.45);
    ctx.fillStyle = theme.text;
    ctx.font = `italic 500 ${fontSize}px 'Playfair Display', Georgia, serif`;
    const lines = wrapText(ctx, `“${cleanText}”`, W - 220);

    const blockHeight = lines.length * lineHeight;
    let startY = Math.max(520, (H - blockHeight) / 2 - 20);
    lines.forEach((line) => {
      ctx.fillText(line, W / 2, startY);
      startY += lineHeight;
    });

    // 6. Accent divider + reference
    const refY = startY + 54;
    ctx.fillStyle = theme.accent;
    ctx.fillRect(W / 2 - 48, refY - 38, 96, 4);

    ctx.font = "700 34px 'Sora', sans-serif";
    ctx.fillText(
      versionLabel ? `${reference} · ${versionLabel}` : reference,
      W / 2,
      refY + 24
    );

    // 7. Footer branding
    ctx.fillStyle = theme.muted;
    ctx.font = "600 24px 'Plus Jakarta Sans', sans-serif";
    ctx.fillText("KEFEL DISCIPULADO", W / 2, H - 150);
  }, [open, theme, verseText, reference, versionLabel]);

  const exportImage = async (share: boolean) => {
    if (!canvasRef.current || exporting) return;
    setExporting(true);
    try {
      const blob = await new Promise<Blob | null>((resolve) =>
        canvasRef.current!.toBlob(resolve, "image/png", 1)
      );
      if (!blob) throw new Error("Falha ao gerar imagem");

      const fileName = `kefel-${reference.replace(/[^a-zA-Z0-9]+/g, "-").toLowerCase()}.png`;
      const file = new File([blob], fileName, { type: "image/png" });

      if (share && navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: reference,
          text: `${reference} — Kefel Discipulado`,
        });
      } else {
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = fileName;
        a.click();
        URL.revokeObjectURL(url);
      }
    } catch {
      // user cancelled share
    } finally {
      setExporting(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-[150] bg-slate-950/80 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, y: 30, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.96 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md max-h-[92dvh] overflow-y-auto rounded-t-[2rem] sm:rounded-[2rem] bg-white dark:bg-[#0D1426] border border-white/15 shadow-2xl p-6 space-y-5"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl btn-gold flex items-center justify-center">
                  <Sparkles size={17} />
                </div>
                <div>
                  <h2 className="font-heading text-base font-extrabold text-slate-900 dark:text-white">
                    Cartão para Stories
                  </h2>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Pronto para Instagram e WhatsApp Status (9:16 HD)
                  </p>
                </div>
              </div>
              <button
                onClick={onClose}
                className="p-2 rounded-full bg-slate-100 dark:bg-white/10 text-slate-500 dark:text-slate-300"
              >
                <X size={17} />
              </button>
            </div>

            {/* Canvas Preview */}
            <div className="flex justify-center">
              <canvas
                ref={canvasRef}
                className="w-[215px] h-[382px] rounded-3xl shadow-2xl border border-slate-200 dark:border-white/15"
              />
            </div>

            {/* Seletor de Estilos */}
            <div className="grid grid-cols-4 gap-2">
              {THEMES.map((t) => (
                <button
                  key={t.id}
                  onClick={() => setTheme(t)}
                  className={`py-2 px-2 rounded-xl text-xs font-bold border transition-all ${
                    theme.id === t.id
                      ? "border-amber-400 ring-2 ring-amber-400/30 text-slate-900 dark:text-white bg-slate-100 dark:bg-white/10"
                      : "border-slate-200 dark:border-white/10 text-slate-500 dark:text-slate-400"
                  }`}
                >
                  <span
                    className="block w-5 h-5 rounded-full mx-auto mb-1 border border-white/30"
                    style={{ background: `linear-gradient(135deg, ${t.bg1}, ${t.bg2})` }}
                  />
                  {t.label}
                </button>
              ))}
            </div>

            {/* Ações */}
            <div className="flex gap-2.5">
              <button
                disabled={exporting}
                onClick={() => exportImage(false)}
                className="flex-1 py-3 rounded-2xl bg-slate-100 dark:bg-white/10 hover:bg-slate-200 dark:hover:bg-white/15 text-slate-800 dark:text-white text-xs font-bold inline-flex items-center justify-center gap-2"
              >
                {exporting ? <Loader2 size={15} className="animate-spin" /> : <Download size={15} />}
                <span>Baixar PNG</span>
              </button>
              <button
                disabled={exporting}
                onClick={() => exportImage(true)}
                className="flex-1 py-3 rounded-2xl btn-premium text-xs font-bold inline-flex items-center justify-center gap-2"
              >
                <Share2 size={15} />
                <span>Compartilhar</span>
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
