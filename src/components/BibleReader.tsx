import { useState, useEffect, useRef, useCallback } from "react";
import { useSearchParams, Link } from "react-router-dom";
import {
  ChevronLeft,
  ChevronRight,
  Search,
  Clock,
  X,
  Copy,
  Bookmark,
  CheckCircle2,
  Type,
  Loader2,
  BookOpen,
  Share2,
  Trophy,
  Flame,
  Sparkles,
  ListChecks,
} from "lucide-react";
import { ReadingPlansPanel } from "./ReadingPlansPanel";
import { VerseStoryGenerator } from "./VerseStoryGenerator";
import {
  BIBLE_BOOKS,
  BIBLE_VERSIONS,
  fetchBibleChapter,
  findBookByIdOrName,
  searchBible,
  type BibleBook,
  type BibleSearchResult,
  type BibleVerse,
  type BibleVersionId,
} from "@/data/bible";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";

const HIGHLIGHT_COLORS = [
  { id: "amber", bg: "#F59E0B", label: "Amarelo" },
  { id: "emerald", bg: "#10B981", label: "Verde" },
  { id: "sky", bg: "#0EA5E9", label: "Azul" },
  { id: "rose", bg: "#F43F5E", label: "Rosa" },
];

const FONT_SIZES = [
  { id: "sm", label: "P", px: 16 },
  { id: "md", label: "M", px: 19 },
  { id: "lg", label: "G", px: 22 },
  { id: "xl", label: "GG", px: 25 },
] as const;

const SYNC_INTERVAL_SECS = 30;

function getHighlightStorageKey(bookId: string, chapter: number) {
  return `kefel_hl_${bookId}_${chapter}`;
}

export default function BibleReader() {
  const { user, setUser, showToast, updateReadingTime } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const [selectedBook, setSelectedBook] = useState<BibleBook>(() => {
    const qBook = searchParams.get("book");
    if (qBook) return findBookByIdOrName(qBook);
    if (user?.last_bible_reading?.bookId) {
      return findBookByIdOrName(user.last_bible_reading.bookId);
    }
    return BIBLE_BOOKS[0];
  });

  const [chapter, setChapter] = useState<number>(() => {
    const qChap = parseInt(searchParams.get("chapter") || "", 10);
    if (!isNaN(qChap) && qChap >= 1) return qChap;
    return user?.last_bible_reading?.chapter || 1;
  });

  const [version, setVersion] = useState<BibleVersionId>(() => {
    const saved = (localStorage.getItem("kefel_bible_version") ||
      user?.last_bible_reading?.version ||
      "ara") as string;
    if (saved === "ara" || saved === "ntlh" || saved === "mensagem") return saved;
    return "ara";
  });

  const [fontSizePx, setFontSizePx] = useState<number>(() => {
    const saved = parseInt(localStorage.getItem("kefel_bible_fontsize") || "19", 10);
    return isNaN(saved) ? 19 : saved;
  });

  const [verses, setVerses] = useState<BibleVerse[]>([]);
  const [loading, setLoading] = useState(true);
  const [readerView, setReaderView] = useState<"read" | "plans">(() =>
    searchParams.get("tab") === "planos" ? "plans" : "read"
  );
  const [storyModal, setStoryModal] = useState<{ text: string; ref: string } | null>(null);

  // Modais e seletores
  const [showSelector, setShowSelector] = useState(false);
  const [selectorStep, setSelectorStep] = useState<"book" | "chapter">("book");
  const [testamentFilter, setTestamentFilter] = useState<"ALL" | "AT" | "NT">("ALL");
  const [bookQuery, setBookQuery] = useState("");
  const [showVersionMenu, setShowVersionMenu] = useState(false);
  const [showFontMenu, setShowFontMenu] = useState(false);
  const [showSearchModal, setShowSearchModal] = useState(false);

  // Busca bíblica real
  const [searchText, setSearchText] = useState("");
  const [searchResults, setSearchResults] = useState<BibleSearchResult[]>([]);
  const [searching, setSearching] = useState(false);

  // Interações com versículos
  const [selectedVerses, setSelectedVerses] = useState<number[]>([]);
  const [favorites, setFavorites] = useState<number[]>([]);
  const [highlights, setHighlights] = useState<Record<number, string>>({});

  // Cronômetro ao vivo (pausa se aba em segundo plano, sincroniza a cada 30s!)
  const [sessionSeconds, setSessionSeconds] = useState(0);
  const [justSynced, setJustSynced] = useState(false);
  const pendingSecondsRef = useRef(0);
  const bookRef = useRef(selectedBook);
  const chapterRef = useRef(chapter);
  const versionRef = useRef(version);
  const readerViewRef = useRef(readerView);
  const readerScrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bookRef.current = selectedBook;
    chapterRef.current = chapter;
    versionRef.current = version;
    readerViewRef.current = readerView;
  }, [selectedBook, chapter, version, readerView]);

  // Limpa query params após leitura inicial
  useEffect(() => {
    if (searchParams.get("tab") === "planos") {
      setReaderView("plans");
    }
    if (searchParams.get("book") || searchParams.get("chapter") || searchParams.get("tab")) {
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  // Persiste versão e tamanho da fonte
  useEffect(() => {
    localStorage.setItem("kefel_bible_version", version);
  }, [version]);

  useEffect(() => {
    localStorage.setItem("kefel_bible_fontsize", String(fontSizePx));
  }, [fontSizePx]);

  // Carrega grifos salvos do capítulo atual
  useEffect(() => {
    try {
      const saved = localStorage.getItem(getHighlightStorageKey(selectedBook.id, chapter));
      setHighlights(saved ? JSON.parse(saved) : {});
    } catch {
      setHighlights({});
    }
  }, [selectedBook.id, chapter]);

  // Salva última posição no perfil
  useEffect(() => {
    if (!user) return;
    const payload = { bookId: selectedBook.id, chapter, version };
    supabase
      .from("kefel_profiles")
      .update({ last_bible_reading: payload })
      .eq("id", user.id)
      .then(() => {
        setUser((prev) => (prev ? { ...prev, last_bible_reading: payload } : prev));
      });
  }, [selectedBook.id, chapter, version, user?.id, setUser]);

  // Carrega versículos + favoritos do capítulo
  useEffect(() => {
    let active = true;
    setLoading(true);
    setSelectedVerses([]);

    Promise.all([
      fetchBibleChapter(selectedBook.id, chapter, version),
      user
        ? supabase
            .from("kefel_favoritos")
            .select("versiculo")
            .eq("user_id", user.id)
            .eq("livro", selectedBook.nome)
            .eq("capitulo", chapter)
        : Promise.resolve({ data: [] }),
    ]).then(([bibleData, favsRes]) => {
      if (!active) return;
      setVerses(bibleData);
      setFavorites(((favsRes.data as any[]) || []).map((f) => f.versiculo));
      setLoading(false);
      readerScrollRef.current?.scrollTo({ top: 0, behavior: "smooth" });
    });

    return () => {
      active = false;
    };
  }, [selectedBook, chapter, version, user?.id]);

  // Flush de tempo acumulado para o ranking em tempo real
  const flushReadingTime = useCallback(async () => {
    const secs = pendingSecondsRef.current;
    if (secs <= 0) return;
    pendingSecondsRef.current = 0;
    await updateReadingTime(
      secs,
      bookRef.current.nome,
      chapterRef.current,
      bookRef.current.id,
      versionRef.current
    );
    setJustSynced(true);
    setTimeout(() => setJustSynced(false), 1800);
  }, [updateReadingTime]);

  // Timer contínuo (1s) com auto-sync a cada 30s e pausa quando a aba fica oculta
  useEffect(() => {
    const interval = setInterval(() => {
      if (document.visibilityState !== "visible" || readerViewRef.current !== "read") return;
      setSessionSeconds((s) => s + 1);
      pendingSecondsRef.current += 1;

      if (pendingSecondsRef.current >= SYNC_INTERVAL_SECS) {
        flushReadingTime();
      }
    }, 1000);

    const handleVisibility = () => {
      if (document.visibilityState === "hidden" && pendingSecondsRef.current > 0) {
        flushReadingTime();
      }
    };

    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", handleVisibility);
      if (pendingSecondsRef.current > 0) {
        flushReadingTime();
      }
    };
  }, [flushReadingTime]);

  const completedChapters = user?.bible_progress || [];
  const currentChapterKey = `${selectedBook.id}_${chapter}`;
  const isChapterDone = completedChapters.includes(currentChapterKey);

  const goToNextChapter = async () => {
    await flushReadingTime();
    if (chapter < selectedBook.capitulos) {
      setChapter((c) => c + 1);
    } else {
      const idx = BIBLE_BOOKS.findIndex((b) => b.id === selectedBook.id);
      if (idx >= 0 && idx < BIBLE_BOOKS.length - 1) {
        setSelectedBook(BIBLE_BOOKS[idx + 1]);
        setChapter(1);
      } else {
        showToast("Você chegou ao final de Apocalipse!", "success");
      }
    }
  };

  const goToPrevChapter = async () => {
    await flushReadingTime();
    if (chapter > 1) {
      setChapter((c) => c - 1);
    } else {
      const idx = BIBLE_BOOKS.findIndex((b) => b.id === selectedBook.id);
      if (idx > 0) {
        const prevBook = BIBLE_BOOKS[idx - 1];
        setSelectedBook(prevBook);
        setChapter(prevBook.capitulos);
      }
    }
  };

  const handleFinishChapter = async () => {
    if (!user) return;
    await flushReadingTime();

    const currentProgress = Array.isArray(user.bible_progress) ? [...user.bible_progress] : [];
    const badges = Array.isArray(user.badges) ? [...user.badges] : [];
    if (!badges.includes("biblia")) badges.push("biblia");

    if (!currentProgress.includes(currentChapterKey)) {
      currentProgress.push(currentChapterKey);
      const { error } = await supabase
        .from("kefel_profiles")
        .update({
          bible_progress: currentProgress,
          badges,
          last_bible_reading: { bookId: selectedBook.id, chapter, version },
        })
        .eq("id", user.id);

      if (!error) {
        setUser((prev) =>
          prev
            ? {
                ...prev,
                bible_progress: currentProgress,
                badges,
                last_bible_reading: { bookId: selectedBook.id, chapter, version },
              }
            : prev
        );
        showToast(`${selectedBook.nome} ${chapter} concluído! Ranking atualizado.`);
      }
    } else {
      showToast("Tempo de releitura salvo no ranking!", "info");
    }

    await goToNextChapter();
  };

  const toggleVerse = (vNum: number) => {
    setSelectedVerses((prev) =>
      prev.includes(vNum) ? prev.filter((v) => v !== vNum) : [...prev, vNum].sort((a, b) => a - b)
    );
  };

  const applyHighlight = (colorHex: string) => {
    setHighlights((prev) => {
      const next = { ...prev };
      selectedVerses.forEach((v) => {
        if (next[v] === colorHex) delete next[v];
        else next[v] = colorHex;
      });
      try {
        localStorage.setItem(getHighlightStorageKey(selectedBook.id, chapter), JSON.stringify(next));
      } catch {
        // ignore quota
      }
      return next;
    });
    setSelectedVerses([]);
  };

  const handleFavoriteSelected = async () => {
    if (!user) return;
    const targets = verses.filter((v) => selectedVerses.includes(v.verse));
    for (const v of targets) {
      const isFav = favorites.includes(v.verse);
      if (isFav) {
        setFavorites((prev) => prev.filter((x) => x !== v.verse));
        await supabase
          .from("kefel_favoritos")
          .delete()
          .eq("user_id", user.id)
          .eq("livro", selectedBook.nome)
          .eq("capitulo", chapter)
          .eq("versiculo", v.verse);
      } else {
        setFavorites((prev) => [...prev, v.verse]);
        await supabase.from("kefel_favoritos").insert({
          user_id: user.id,
          livro: selectedBook.nome,
          capitulo: chapter,
          versiculo: v.verse,
          texto: v.text,
        });
      }
    }
    showToast("Favoritos atualizados!");
    setSelectedVerses([]);
  };

  const handleCopyOrShare = (share = false) => {
    const chosen = verses.filter((v) => selectedVerses.includes(v.verse));
    const versionInfo = BIBLE_VERSIONS.find((v) => v.id === version);
    const body = chosen
      .map((v) => (version === "mensagem" ? v.text : `${v.verse}. ${v.text}`))
      .join("\n");
    const refLabel = `${selectedBook.nome} ${chapter}:${selectedVerses.join(",")} (${versionInfo?.shortName || version.toUpperCase()})`;
    const msg = `${refLabel}\n\n${body}\n\nKefel Discipulado`;

    if (share && navigator.share) {
      navigator.share({ text: msg }).catch(() => {});
    } else {
      navigator.clipboard.writeText(msg);
      showToast("Versículo copiado!", "info");
    }
    setSelectedVerses([]);
  };

  const handleOpenStory = () => {
    const chosen = verses.filter((v) => selectedVerses.includes(v.verse));
    const body = chosen.map((v) => v.text).join(" ");
    const refLabel = `${selectedBook.nome} ${chapter}:${selectedVerses.join(",")}`;
    setStoryModal({ text: body, ref: refLabel });
    setSelectedVerses([]);
  };

  const runSearch = async (query: string) => {
    setSearchText(query);
    if (query.trim().length < 3) {
      setSearchResults([]);
      return;
    }
    setSearching(true);
    const res = await searchBible(query, version, 40);
    setSearchResults(res);
    setSearching(false);
  };

  const filteredBooks = BIBLE_BOOKS.filter((b) => {
    if (testamentFilter !== "ALL" && b.testamento !== testamentFilter) return false;
    if (bookQuery.trim()) {
      return (
        b.nome.toLowerCase().includes(bookQuery.toLowerCase()) ||
        b.abrev.toLowerCase().includes(bookQuery.toLowerCase())
      );
    }
    return true;
  });

  const activeVersionObj = BIBLE_VERSIONS.find((v) => v.id === version) || BIBLE_VERSIONS[0];
  const isFirstChapterOfBible = selectedBook.id === "1" && chapter === 1;
  const isLastChapterOfBible = selectedBook.id === "66" && chapter === 22;

  return (
    <div className="flex flex-col h-[calc(100dvh-4rem)] lg:h-dvh bg-white dark:bg-[#090D16]">
      {/* Sticky Top Reader Bar */}
      <header className="sticky top-0 z-30 bg-white/95 dark:bg-[#0F1523]/95 backdrop-blur-md border-b border-slate-200/80 dark:border-white/10 pt-safe">
        <div className="max-w-3xl mx-auto px-3 sm:px-6 h-14 flex items-center justify-between gap-2">
          {/* Book + Version selectors */}
          <div className="flex items-center gap-1.5 min-w-0">
            <button
              onClick={() => {
                setSelectorStep("book");
                setShowSelector(true);
              }}
              className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-white/10 hover:bg-slate-200/80 dark:hover:bg-white/15 text-slate-900 dark:text-white text-sm font-bold truncate max-w-[165px] sm:max-w-none transition-colors"
            >
              {selectedBook.nome} {chapter}
            </button>

            <div className="relative">
              <button
                onClick={() => {
                  setShowVersionMenu((v) => !v);
                  setShowFontMenu(false);
                }}
                className="px-2.5 py-1.5 rounded-xl bg-[#1B3B6B]/10 dark:bg-blue-500/20 text-[#1B3B6B] dark:text-blue-300 text-xs font-bold hover:bg-[#1B3B6B]/20 transition-colors"
              >
                {activeVersionObj.shortName}
              </button>

              {showVersionMenu && (
                <div className="absolute left-0 mt-2 w-64 rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-white/10 shadow-xl p-2 z-50">
                  {BIBLE_VERSIONS.map((v) => (
                    <button
                      key={v.id}
                      onClick={() => {
                        setVersion(v.id);
                        setShowVersionMenu(false);
                      }}
                      className={`w-full text-left px-3 py-2.5 rounded-xl transition-colors ${
                        version === v.id
                          ? "bg-[#1B3B6B] text-white"
                          : "hover:bg-slate-100 dark:hover:bg-white/5 text-slate-800 dark:text-slate-100"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold">{v.shortName}</span>
                        {version === v.id && <CheckCircle2 size={14} />}
                      </div>
                      <p className={`text-[11px] mt-0.5 ${version === v.id ? "text-blue-100" : "text-slate-500 dark:text-slate-400"}`}>
                        {v.name}
                      </p>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right tools: Search, Font, Live Timer */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={() => setShowSearchModal(true)}
              aria-label="Buscar na Bíblia"
              className="p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors"
            >
              <Search size={18} />
            </button>

            <div className="relative">
              <button
                onClick={() => {
                  setShowFontMenu((v) => !v);
                  setShowVersionMenu(false);
                }}
                aria-label="Tamanho do texto"
                className="p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors"
              >
                <Type size={18} />
              </button>

              {showFontMenu && (
                <div className="absolute right-0 mt-2 p-2 rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-white/10 shadow-xl flex items-center gap-1.5 z-50">
                  {FONT_SIZES.map((fs) => (
                    <button
                      key={fs.id}
                      onClick={() => {
                        setFontSizePx(fs.px);
                        setShowFontMenu(false);
                      }}
                      className={`w-9 h-9 rounded-xl text-xs font-bold transition-colors ${
                        fontSizePx === fs.px
                          ? "bg-[#1B3B6B] text-white"
                          : "bg-slate-100 dark:bg-white/5 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-white/10"
                      }`}
                    >
                      {fs.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <Link
              to="/ranking"
              title="Tempo de leitura sincronizando ao vivo no Ranking"
              className={`px-2.5 py-1.5 rounded-xl flex items-center gap-1.5 text-xs font-bold tabular-nums transition-colors ${
                justSynced
                  ? "bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300"
                  : "bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200"
              }`}
            >
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <Clock size={12} className="hidden sm:block" />
              <span>
                {Math.floor(sessionSeconds / 60)}:{String(sessionSeconds % 60).padStart(2, "0")}
              </span>
            </Link>
          </div>
        </div>

        {/* Sub-bar: Leitura vs Planos + Ofensiva */}
        <div className="max-w-3xl mx-auto px-3 sm:px-6 pb-2.5 flex items-center justify-between gap-2">
          <div className="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200/70 dark:border-white/10">
            <button
              onClick={() => setReaderView("read")}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                readerView === "read"
                  ? "bg-white dark:bg-[#1B3B6B] text-slate-900 dark:text-white shadow-sm"
                  : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white"
              }`}
            >
              <BookOpen size={13} />
              Leitura
            </button>
            <button
              onClick={() => {
                flushReadingTime();
                setReaderView("plans");
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                readerView === "plans"
                  ? "bg-white dark:bg-[#1B3B6B] text-slate-900 dark:text-white shadow-sm"
                  : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white"
              }`}
            >
              <ListChecks size={13} />
              Planos
            </button>
          </div>

          <button
            onClick={() => {
              flushReadingTime();
              setReaderView("plans");
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/12 border border-amber-500/25 text-amber-700 dark:text-amber-300 text-xs font-bold"
            title="Sua sequência de dias consecutivos lendo a Bíblia"
          >
            <Flame size={13} className="text-amber-500 fill-amber-500/30" />
            <span>
              {user?.streak_days || 0} {(user?.streak_days || 0) === 1 ? "dia" : "dias"}
            </span>
          </button>
        </div>
      </header>

      {/* Main Reading Content or Guided Plans */}
      <div
        ref={readerScrollRef}
        onClick={() => {
          if (showVersionMenu) setShowVersionMenu(false);
          if (showFontMenu) setShowFontMenu(false);
        }}
        className="flex-1 overflow-y-auto px-5 sm:px-8 py-6 sm:py-10"
      >
        {readerView === "plans" ? (
          <div className="max-w-2xl mx-auto pb-24">
            <ReadingPlansPanel
              onOpenChapter={(bookId, ch) => {
                setSelectedBook(findBookByIdOrName(bookId));
                setChapter(ch);
                setReaderView("read");
              }}
            />
          </div>
        ) : loading ? (
          <div className="h-full flex flex-col items-center justify-center gap-3 text-slate-400">
            <Loader2 className="animate-spin text-[#1B3B6B] dark:text-blue-400" size={28} />
            <p className="text-xs font-medium">Carregando {activeVersionObj.shortName}...</p>
          </div>
        ) : (
          <article className="max-w-2xl mx-auto pb-28">
            <div className="mb-8 flex items-center justify-between gap-4 border-b border-slate-100 dark:border-white/5 pb-5">
              <div>
                <p className="text-xs font-semibold text-[#1B3B6B] dark:text-blue-400">
                  {activeVersionObj.name}
                </p>
                <h1 className="font-bible text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white mt-1">
                  {selectedBook.nome} {chapter}
                </h1>
              </div>
              {isChapterDone && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-xs font-semibold shrink-0">
                  <CheckCircle2 size={14} /> Lido
                </span>
              )}
            </div>

            {verses.length === 0 ? (
              <div className="py-12 text-center text-slate-500">
                <p className="text-sm">Não foi possível carregar este capítulo.</p>
              </div>
            ) : (
              <div
                className="font-bible text-slate-800 dark:text-slate-200 space-y-3"
                style={{ fontSize: `${fontSizePx}px`, lineHeight: 1.85 }}
              >
                {verses.map((v) => {
                  const isSelected = selectedVerses.includes(v.verse);
                  const isFav = favorites.includes(v.verse);
                  const hlColor = highlights[v.verse];
                  return (
                    <p
                      key={v.verse}
                      id={`verse-${v.verse}`}
                      onClick={() => toggleVerse(v.verse)}
                      className={`cursor-pointer rounded-lg px-2 py-1 -mx-2 transition-colors ${
                        isSelected
                          ? "bg-[#1B3B6B]/15 dark:bg-blue-500/25 ring-1 ring-[#1B3B6B]/30"
                          : "hover:bg-slate-100/70 dark:hover:bg-white/5"
                      }`}
                      style={
                        !isSelected && hlColor
                          ? { backgroundColor: `${hlColor}2B` }
                          : undefined
                      }
                    >
                      {version !== "mensagem" && (
                        <sup
                          className={`text-[11px] font-sans font-bold mr-1.5 select-none ${
                            isFav ? "text-amber-500" : "text-slate-400 dark:text-slate-500"
                          }`}
                        >
                          {v.verse}
                        </sup>
                      )}
                      <span>{v.text}</span>
                    </p>
                  );
                })}
              </div>
            )}

            {/* Rodapé de Conclusão + Navegação (dentro do fluxo, nunca atrás do BottomNav!) */}
            <div className="mt-12 pt-8 border-t border-slate-200/80 dark:border-white/10 space-y-5">
              <button
                onClick={handleFinishChapter}
                className="w-full py-3.5 rounded-2xl bg-[#1B3B6B] hover:bg-[#152f57] text-white font-semibold text-sm shadow-sm active:scale-[0.99] transition-all flex items-center justify-center gap-2"
              >
                <CheckCircle2 size={18} />
                <span>{isChapterDone ? "Avançar para o próximo capítulo" : "Concluir Capítulo e Avançar"}</span>
              </button>

              <div className="flex items-center justify-between gap-3">
                <button
                  disabled={isFirstChapterOfBible}
                  onClick={goToPrevChapter}
                  className="flex-1 py-3 px-4 rounded-xl bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center justify-center gap-1.5 disabled:opacity-35 transition-colors"
                >
                  <ChevronLeft size={16} /> Capítulo Anterior
                </button>

                <button
                  disabled={isLastChapterOfBible}
                  onClick={goToNextChapter}
                  className="flex-1 py-3 px-4 rounded-xl bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center justify-center gap-1.5 disabled:opacity-35 transition-colors"
                >
                  Próximo Capítulo <ChevronRight size={16} />
                </button>
              </div>

              <div className="flex items-center justify-center gap-2 text-xs text-slate-400 pt-1">
                <Trophy size={13} className="text-amber-500" />
                <span>Seu tempo de leitura atualiza o Ranking ao vivo a cada 30s.</span>
              </div>
            </div>
          </article>
        )}
      </div>

      {/* Barra Flutuante de Versículos Selecionados (sempre acima do BottomNav) */}
      {selectedVerses.length > 0 && (
        <div className="fixed bottom-20 lg:bottom-6 left-3 right-3 lg:left-72 lg:right-8 z-50 flex justify-center pointer-events-none">
          <div className="pointer-events-auto w-full max-w-lg rounded-2xl bg-slate-900 dark:bg-[#161F33] text-white border border-white/10 shadow-2xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-200">
                {selectedBook.nome} {chapter}:{selectedVerses.join(",")}
              </span>
              <button
                onClick={() => setSelectedVerses([])}
                className="p-1 rounded-full bg-white/10 hover:bg-white/20"
              >
                <X size={15} />
              </button>
            </div>

            <div className="flex items-center justify-between gap-3">
              {/* Cores de grifo */}
              <div className="flex items-center gap-2">
                {HIGHLIGHT_COLORS.map((c) => (
                  <button
                    key={c.id}
                    onClick={() => applyHighlight(c.bg)}
                    title={`Grifar em ${c.label}`}
                    className="w-8 h-8 rounded-full border-2 border-white/20 active:scale-90 transition-transform"
                    style={{ backgroundColor: c.bg }}
                  />
                ))}
              </div>

              {/* Ações */}
              <div className="flex items-center gap-1.5 flex-wrap justify-end">
                <button
                  onClick={handleOpenStory}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-500/25 hover:bg-amber-500/35 text-amber-200 border border-amber-400/30 text-xs font-bold transition-colors"
                  title="Criar imagem para Story / Status"
                >
                  <Sparkles size={14} />
                  <span>Story</span>
                </button>
                <button
                  onClick={handleFavoriteSelected}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold transition-colors"
                >
                  <Bookmark
                    size={15}
                    className={
                      selectedVerses.some((v) => favorites.includes(v))
                        ? "text-amber-400 fill-amber-400"
                        : ""
                    }
                  />
                  <span>Salvar</span>
                </button>
                <button
                  onClick={() => handleCopyOrShare(false)}
                  className="p-2 rounded-xl bg-white/10 hover:bg-white/20 transition-colors"
                  title="Copiar"
                >
                  <Copy size={15} />
                </button>
                <button
                  onClick={() => handleCopyOrShare(true)}
                  className="p-2 rounded-xl bg-white/10 hover:bg-white/20 transition-colors"
                  title="Compartilhar"
                >
                  <Share2 size={15} />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Seletor de Livro e Capítulo */}
      {showSelector && (
        <div
          className="fixed inset-0 z-[100] bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setShowSelector(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-[#111827] w-full max-w-lg h-[82dvh] rounded-t-3xl sm:rounded-3xl border border-slate-200 dark:border-white/10 shadow-2xl flex flex-col overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-slate-100 dark:border-white/10 flex items-center justify-between">
              <div className="flex items-center gap-2">
                {selectorStep === "chapter" && (
                  <button
                    onClick={() => setSelectorStep("book")}
                    className="p-1.5 rounded-lg bg-slate-100 dark:bg-white/10 text-slate-600 dark:text-slate-200"
                  >
                    <ChevronLeft size={16} />
                  </button>
                )}
                <h2 className="font-heading text-base font-bold text-slate-900 dark:text-white">
                  {selectorStep === "book" ? "Selecionar Livro" : `${selectedBook.nome} — Capítulos`}
                </h2>
              </div>
              <button
                onClick={() => setShowSelector(false)}
                className="p-2 rounded-full bg-slate-100 dark:bg-white/10 text-slate-500 dark:text-slate-300"
              >
                <X size={18} />
              </button>
            </div>

            {selectorStep === "book" ? (
              <>
                <div className="px-5 pt-4 pb-3 space-y-3 border-b border-slate-100 dark:border-white/5">
                  <div className="relative">
                    <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      value={bookQuery}
                      onChange={(e) => setBookQuery(e.target.value)}
                      placeholder="Filtrar livro..."
                      className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-slate-100 dark:bg-white/5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1B3B6B]/30"
                    />
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        { id: "ALL", label: "Todos (66)" },
                        { id: "AT", label: "Antigo (39)" },
                        { id: "NT", label: "Novo (27)" },
                      ] as const
                    ).map((t) => (
                      <button
                        key={t.id}
                        onClick={() => setTestamentFilter(t.id)}
                        className={`py-2 rounded-lg text-xs font-semibold transition-colors ${
                          testamentFilter === t.id
                            ? "bg-[#1B3B6B] text-white"
                            : "bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-300"
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto p-3 grid grid-cols-2 gap-1.5 content-start">
                  {filteredBooks.map((b) => {
                    const isActive = selectedBook.id === b.id;
                    return (
                      <button
                        key={b.id}
                        onClick={() => {
                          setSelectedBook(b);
                          setSelectorStep("chapter");
                        }}
                        className={`px-3.5 py-3 rounded-xl text-left transition-colors flex items-center justify-between ${
                          isActive
                            ? "bg-[#1B3B6B] text-white font-semibold"
                            : "hover:bg-slate-100 dark:hover:bg-white/5 text-slate-700 dark:text-slate-200"
                        }`}
                      >
                        <span className="text-sm truncate">{b.nome}</span>
                        <span
                          className={`text-[11px] ${
                            isActive ? "text-blue-200" : "text-slate-400"
                          }`}
                        >
                          {b.capitulos}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </>
            ) : (
              <div className="flex-1 overflow-y-auto p-5 grid grid-cols-5 sm:grid-cols-6 gap-2.5 content-start">
                {Array.from({ length: selectedBook.capitulos }, (_, i) => i + 1).map((c) => {
                  const isDone = completedChapters.includes(`${selectedBook.id}_${c}`);
                  const isCurrent = chapter === c;
                  return (
                    <button
                      key={c}
                      onClick={() => {
                        setChapter(c);
                        setShowSelector(false);
                      }}
                      className={`h-11 rounded-xl text-sm font-semibold relative transition-all ${
                        isCurrent
                          ? "bg-[#1B3B6B] text-white shadow-sm"
                          : isDone
                          ? "bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30"
                          : "bg-slate-100 dark:bg-white/5 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-white/10"
                      }`}
                    >
                      {c}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Modal Busca Completa na Bíblia */}
      {showSearchModal && (
        <div
          className="fixed inset-0 z-[100] bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setShowSearchModal(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-[#111827] w-full max-w-lg h-[82dvh] rounded-t-3xl sm:rounded-3xl border border-slate-200 dark:border-white/10 shadow-2xl flex flex-col overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-slate-100 dark:border-white/10 flex items-center gap-3">
              <Search size={18} className="text-slate-400 shrink-0" />
              <input
                autoFocus
                value={searchText}
                onChange={(e) => runSearch(e.target.value)}
                placeholder={`Buscar na versão ${activeVersionObj.shortName} (mín. 3 letras)...`}
                className="flex-1 bg-transparent text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none"
              />
              <button
                onClick={() => setShowSearchModal(false)}
                className="p-1.5 rounded-full bg-slate-100 dark:bg-white/10 text-slate-500 dark:text-slate-300"
              >
                <X size={16} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
              {searching ? (
                <div className="py-12 flex justify-center">
                  <Loader2 className="animate-spin text-[#1B3B6B]" />
                </div>
              ) : searchText.trim().length < 3 ? (
                <div className="py-16 text-center text-slate-400 space-y-2">
                  <BookOpen size={30} className="mx-auto opacity-40" />
                  <p className="text-xs">Digite uma palavra ou trecho para pesquisar em todos os 66 livros.</p>
                </div>
              ) : searchResults.length === 0 ? (
                <p className="py-12 text-center text-sm text-slate-500">
                  Nenhum resultado encontrado para “{searchText}”.
                </p>
              ) : (
                searchResults.map((res, idx) => (
                  <button
                    key={`${res.bookId}-${res.chapter}-${res.verse}-${idx}`}
                    onClick={() => {
                      const b = findBookByIdOrName(res.bookId);
                      setSelectedBook(b);
                      setChapter(res.chapter);
                      setReaderView("read");
                      setShowSearchModal(false);
                    }}
                    className="w-full text-left p-3.5 rounded-2xl bg-slate-50 dark:bg-white/5 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors"
                  >
                    <p className="text-xs font-bold text-[#1B3B6B] dark:text-blue-400">
                      {res.bookName} {res.chapter}:{res.verse}
                    </p>
                    <p className="text-xs text-slate-700 dark:text-slate-300 mt-1 line-clamp-2 leading-relaxed">
                      {res.text}
                    </p>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}
      {/* Gerador de Cartão de Versículo para Stories */}
      <VerseStoryGenerator
        open={!!storyModal}
        onClose={() => setStoryModal(null)}
        verseText={storyModal?.text || ""}
        reference={storyModal?.ref || ""}
        versionLabel={activeVersionObj.shortName}
      />
    </div>
  );
}
