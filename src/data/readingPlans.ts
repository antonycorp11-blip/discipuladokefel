export interface ReadingPlanDay {
  day: number;
  title: string;
  bookId: string;
  bookName: string;
  chapter: number;
}

export interface ReadingPlan {
  id: string;
  title: string;
  subtitle: string;
  durationLabel: string;
  accent: string;
  days: ReadingPlanDay[];
}

export const READING_PLANS: ReadingPlan[] = [
  {
    id: "joao-21",
    title: "Evangelho de João",
    subtitle: "Conheça profundamente o coração e os sinais de Jesus em 21 dias.",
    durationLabel: "21 dias",
    accent: "from-[#1B3B6B] to-blue-600",
    days: Array.from({ length: 21 }, (_, i) => ({
      day: i + 1,
      title: `João capítulo ${i + 1}`,
      bookId: "43",
      bookName: "João",
      chapter: i + 1,
    })),
  },
  {
    id: "proverbios-31",
    title: "Sabedoria em Provérbios",
    subtitle: "Um capítulo de Provérbios por dia para decisões sábias e vida prática.",
    durationLabel: "31 dias",
    accent: "from-amber-500 to-orange-600",
    days: Array.from({ length: 31 }, (_, i) => ({
      day: i + 1,
      title: `Provérbios capítulo ${i + 1}`,
      bookId: "20",
      bookName: "Provérbios",
      chapter: i + 1,
    })),
  },
  {
    id: "salmos-14",
    title: "Salmos de Fé e Consolo",
    subtitle: "14 dias fortalecendo a confiança em Deus através dos Salmos.",
    durationLabel: "14 dias",
    accent: "from-indigo-600 to-violet-600",
    days: [
      { day: 1, title: "O caminho do justo", bookId: "19", bookName: "Salmos", chapter: 1 },
      { day: 2, title: "O Senhor é o meu pastor", bookId: "19", bookName: "Salmos", chapter: 23 },
      { day: 3, title: "O Senhor é a minha luz", bookId: "19", bookName: "Salmos", chapter: 27 },
      { day: 4, title: "Alegria que vem pela manhã", bookId: "19", bookName: "Salmos", chapter: 30 },
      { day: 5, title: "Provai e vede que o Senhor é bom", bookId: "19", bookName: "Salmos", chapter: 34 },
      { day: 6, title: "Entrega o teu caminho ao Senhor", bookId: "19", bookName: "Salmos", chapter: 37 },
      { day: 7, title: "Deus é o nosso refúgio", bookId: "19", bookName: "Salmos", chapter: 46 },
      { day: 8, title: "Cria em mim um coração puro", bookId: "19", bookName: "Salmos", chapter: 51 },
      { day: 9, title: "A minha alma tem sede de Deus", bookId: "19", bookName: "Salmos", chapter: 63 },
      { day: 10, title: "À sombra do Onipotente", bookId: "19", bookName: "Salmos", chapter: 91 },
      { day: 11, title: "Bendize, ó minha alma", bookId: "19", bookName: "Salmos", chapter: 103 },
      { day: 12, title: "De onde me virá o socorro", bookId: "19", bookName: "Salmos", chapter: 121 },
      { day: 13, title: "Tu me sondas e me conheces", bookId: "19", bookName: "Salmos", chapter: 139 },
      { day: 14, title: "Tudo quanto tem fôlego louve", bookId: "19", bookName: "Salmos", chapter: 150 },
    ],
  },
  {
    id: "cartas-paulo-22",
    title: "Vida Cristã nas Cartas",
    subtitle: "Efésios, Filipenses, Colossenses e Romanos (seleção) para maturidade espiritual.",
    durationLabel: "22 dias",
    accent: "from-emerald-600 to-teal-600",
    days: [
      ...Array.from({ length: 6 }, (_, i) => ({
        day: i + 1,
        title: `Efésios ${i + 1}`,
        bookId: "49",
        bookName: "Efésios",
        chapter: i + 1,
      })),
      ...Array.from({ length: 4 }, (_, i) => ({
        day: 7 + i,
        title: `Filipenses ${i + 1}`,
        bookId: "50",
        bookName: "Filipenses",
        chapter: i + 1,
      })),
      ...Array.from({ length: 4 }, (_, i) => ({
        day: 11 + i,
        title: `Colossenses ${i + 1}`,
        bookId: "51",
        bookName: "Colossenses",
        chapter: i + 1,
      })),
      ...Array.from({ length: 8 }, (_, i) => ({
        day: 15 + i,
        title: `Romanos ${i + 5}`,
        bookId: "45",
        bookName: "Romanos",
        chapter: i + 5,
      })),
    ],
  },
];
