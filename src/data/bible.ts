export type BibleVersionId = 'ara' | 'ntlh' | 'mensagem';

export interface BibleVersionInfo {
  id: BibleVersionId;
  shortName: string;
  name: string;
  description: string;
}

export const BIBLE_VERSIONS: BibleVersionInfo[] = [
  {
    id: 'ara',
    shortName: 'ARA',
    name: 'Almeida Revista e Atualizada',
    description: 'Tradução clássica, fiel e reverente',
  },
  {
    id: 'ntlh',
    shortName: 'NTLH',
    name: 'Nova Tradução na Linguagem de Hoje',
    description: 'Linguagem clara, atual e acessível',
  },
  {
    id: 'mensagem',
    shortName: 'MSG',
    name: 'A Mensagem',
    description: 'Linguagem contemporânea e devocional',
  },
];

export interface BibleVerse {
  book_id: string;
  chapter: number;
  verse: number;
  text: string;
}

export interface BibleBook {
  id: string; // 1..66
  nome: string;
  abrev: string;
  testamento: 'AT' | 'NT';
  capitulos: number;
}

export interface BibleSearchResult {
  bookId: string;
  bookName: string;
  chapter: number;
  verse: number;
  text: string;
}

export const BIBLE_BOOKS: BibleBook[] = [
  { id: '1', nome: 'Gênesis', abrev: 'Gn', testamento: 'AT', capitulos: 50 },
  { id: '2', nome: 'Êxodo', abrev: 'Ex', testamento: 'AT', capitulos: 40 },
  { id: '3', nome: 'Levítico', abrev: 'Lv', testamento: 'AT', capitulos: 27 },
  { id: '4', nome: 'Números', abrev: 'Nm', testamento: 'AT', capitulos: 36 },
  { id: '5', nome: 'Deuteronômio', abrev: 'Dt', testamento: 'AT', capitulos: 34 },
  { id: '6', nome: 'Josué', abrev: 'Js', testamento: 'AT', capitulos: 24 },
  { id: '7', nome: 'Juízes', abrev: 'Jz', testamento: 'AT', capitulos: 21 },
  { id: '8', nome: 'Rute', abrev: 'Rt', testamento: 'AT', capitulos: 4 },
  { id: '9', nome: '1 Samuel', abrev: '1Sm', testamento: 'AT', capitulos: 31 },
  { id: '10', nome: '2 Samuel', abrev: '2Sm', testamento: 'AT', capitulos: 24 },
  { id: '11', nome: '1 Reis', abrev: '1Rs', testamento: 'AT', capitulos: 22 },
  { id: '12', nome: '2 Reis', abrev: '2Rs', testamento: 'AT', capitulos: 25 },
  { id: '13', nome: '1 Crônicas', abrev: '1Cr', testamento: 'AT', capitulos: 29 },
  { id: '14', nome: '2 Crônicas', abrev: '2Cr', testamento: 'AT', capitulos: 36 },
  { id: '15', nome: 'Esdras', abrev: 'Ed', testamento: 'AT', capitulos: 10 },
  { id: '16', nome: 'Neemias', abrev: 'Ne', testamento: 'AT', capitulos: 13 },
  { id: '17', nome: 'Ester', abrev: 'Et', testamento: 'AT', capitulos: 10 },
  { id: '18', nome: 'Jó', abrev: 'Jó', testamento: 'AT', capitulos: 42 },
  { id: '19', nome: 'Salmos', abrev: 'Sl', testamento: 'AT', capitulos: 150 },
  { id: '20', nome: 'Provérbios', abrev: 'Pv', testamento: 'AT', capitulos: 31 },
  { id: '21', nome: 'Eclesiastes', abrev: 'Ec', testamento: 'AT', capitulos: 12 },
  { id: '22', nome: 'Cantares', abrev: 'Ct', testamento: 'AT', capitulos: 8 },
  { id: '23', nome: 'Isaías', abrev: 'Is', testamento: 'AT', capitulos: 66 },
  { id: '24', nome: 'Jeremias', abrev: 'Jr', testamento: 'AT', capitulos: 52 },
  { id: '25', nome: 'Lamentações', abrev: 'Lm', testamento: 'AT', capitulos: 5 },
  { id: '26', nome: 'Ezequiel', abrev: 'Ez', testamento: 'AT', capitulos: 48 },
  { id: '27', nome: 'Daniel', abrev: 'Dn', testamento: 'AT', capitulos: 12 },
  { id: '28', nome: 'Oseias', abrev: 'Os', testamento: 'AT', capitulos: 14 },
  { id: '29', nome: 'Joel', abrev: 'Jl', testamento: 'AT', capitulos: 3 },
  { id: '30', nome: 'Amós', abrev: 'Am', testamento: 'AT', capitulos: 9 },
  { id: '31', nome: 'Obadias', abrev: 'Ob', testamento: 'AT', capitulos: 1 },
  { id: '32', nome: 'Jonas', abrev: 'Jn', testamento: 'AT', capitulos: 4 },
  { id: '33', nome: 'Miqueias', abrev: 'Mq', testamento: 'AT', capitulos: 7 },
  { id: '34', nome: 'Naum', abrev: 'Na', testamento: 'AT', capitulos: 3 },
  { id: '35', nome: 'Habacuque', abrev: 'Hc', testamento: 'AT', capitulos: 3 },
  { id: '36', nome: 'Sofonias', abrev: 'Sf', testamento: 'AT', capitulos: 3 },
  { id: '37', nome: 'Ageu', abrev: 'Ag', testamento: 'AT', capitulos: 2 },
  { id: '38', nome: 'Zacarias', abrev: 'Zc', testamento: 'AT', capitulos: 14 },
  { id: '39', nome: 'Malaquias', abrev: 'Ml', testamento: 'AT', capitulos: 4 },
  { id: '40', nome: 'Mateus', abrev: 'Mt', testamento: 'NT', capitulos: 28 },
  { id: '41', nome: 'Marcos', abrev: 'Mc', testamento: 'NT', capitulos: 16 },
  { id: '42', nome: 'Lucas', abrev: 'Lc', testamento: 'NT', capitulos: 24 },
  { id: '43', nome: 'João', abrev: 'Jo', testamento: 'NT', capitulos: 21 },
  { id: '44', nome: 'Atos', abrev: 'At', testamento: 'NT', capitulos: 28 },
  { id: '45', nome: 'Romanos', abrev: 'Rm', testamento: 'NT', capitulos: 16 },
  { id: '46', nome: '1 Coríntios', abrev: '1Co', testamento: 'NT', capitulos: 16 },
  { id: '47', nome: '2 Coríntios', abrev: '2Co', testamento: 'NT', capitulos: 13 },
  { id: '48', nome: 'Gálatas', abrev: 'Gl', testamento: 'NT', capitulos: 6 },
  { id: '49', nome: 'Efésios', abrev: 'Ef', testamento: 'NT', capitulos: 6 },
  { id: '50', nome: 'Filipenses', abrev: 'Fp', testamento: 'NT', capitulos: 4 },
  { id: '51', nome: 'Colossenses', abrev: 'Cl', testamento: 'NT', capitulos: 4 },
  { id: '52', nome: '1 Tessalonicenses', abrev: '1Ts', testamento: 'NT', capitulos: 5 },
  { id: '53', nome: '2 Tessalonicenses', abrev: '2Ts', testamento: 'NT', capitulos: 3 },
  { id: '54', nome: '1 Timóteo', abrev: '1Tm', testamento: 'NT', capitulos: 6 },
  { id: '55', nome: '2 Timóteo', abrev: '2Tm', testamento: 'NT', capitulos: 4 },
  { id: '56', nome: 'Tito', abrev: 'Tt', testamento: 'NT', capitulos: 3 },
  { id: '57', nome: 'Filemon', abrev: 'Fm', testamento: 'NT', capitulos: 1 },
  { id: '58', nome: 'Hebreus', abrev: 'Hb', testamento: 'NT', capitulos: 13 },
  { id: '59', nome: 'Tiago', abrev: 'Tg', testamento: 'NT', capitulos: 5 },
  { id: '60', nome: '1 Pedro', abrev: '1Pe', testamento: 'NT', capitulos: 5 },
  { id: '61', nome: '2 Pedro', abrev: '2Pe', testamento: 'NT', capitulos: 3 },
  { id: '62', nome: '1 João', abrev: '1Jo', testamento: 'NT', capitulos: 5 },
  { id: '63', nome: '2 João', abrev: '2Jo', testamento: 'NT', capitulos: 1 },
  { id: '64', nome: '3 João', abrev: '3Jo', testamento: 'NT', capitulos: 1 },
  { id: '65', nome: 'Judas', abrev: 'Jd', testamento: 'NT', capitulos: 1 },
  { id: '66', nome: 'Apocalipse', abrev: 'Ap', testamento: 'NT', capitulos: 22 },
];

export const TOTAL_BIBLE_CHAPTERS = 1189;

const bibleCache: Partial<Record<BibleVersionId, Array<{ abbrev?: string; name?: string; chapters: string[][] }>>> = {};

export function findBookByIdOrName(idOrName?: string | null): BibleBook {
  if (!idOrName) return BIBLE_BOOKS[0];
  const byId = BIBLE_BOOKS.find((b) => b.id === String(idOrName));
  if (byId) return byId;
  const normalized = String(idOrName).toLowerCase().trim();
  return BIBLE_BOOKS.find((b) => b.nome.toLowerCase() === normalized) || BIBLE_BOOKS[0];
}

async function loadVersionData(version: BibleVersionId) {
  if (!bibleCache[version]) {
    const res = await fetch(`/data/bible_${version}.json`);
    if (!res.ok) throw new Error(`Falha ao carregar versão ${version.toUpperCase()}`);
    bibleCache[version] = await res.json();
  }
  return bibleCache[version]!;
}

export async function fetchBibleChapter(
  bookId: string,
  chapter: number,
  version: BibleVersionId = 'ara'
): Promise<BibleVerse[]> {
  try {
    const data = await loadVersionData(version);
    const bookIdx = parseInt(bookId, 10) - 1;
    const book = data[bookIdx];
    const versesArr = book?.chapters?.[chapter - 1];
    if (!Array.isArray(versesArr)) return [];

    return versesArr
      .filter((t): t is string => typeof t === 'string' && t.trim().length > 0)
      .map((text, idx) => ({
        book_id: bookId,
        chapter,
        verse: idx + 1,
        text: text.trim(),
      }));
  } catch (err) {
    console.error('[Bible] Erro ao carregar capítulo:', err);
    return [];
  }
}

export async function searchBible(
  query: string,
  version: BibleVersionId = 'ara',
  limit = 40
): Promise<BibleSearchResult[]> {
  const clean = query.trim().toLowerCase();
  if (clean.length < 3) return [];

  const data = await loadVersionData(version);
  const results: BibleSearchResult[] = [];

  for (let bIdx = 0; bIdx < data.length; bIdx++) {
    const bookMeta = BIBLE_BOOKS[bIdx];
    const chapters = data[bIdx]?.chapters || [];
    for (let cIdx = 0; cIdx < chapters.length; cIdx++) {
      const verses = chapters[cIdx] || [];
      for (let vIdx = 0; vIdx < verses.length; vIdx++) {
        const text = verses[vIdx];
        if (typeof text === 'string' && text.toLowerCase().includes(clean)) {
          results.push({
            bookId: bookMeta.id,
            bookName: bookMeta.nome,
            chapter: cIdx + 1,
            verse: vIdx + 1,
            text: text.trim(),
          });
          if (results.length >= limit) return results;
        }
      }
    }
  }
  return results;
}

const DAILY_VERSES = [
  { text: 'Lâmpada para os meus pés é a tua palavra e luz para os meus caminhos.', ref: 'Salmos 119:105', bookId: '19', chapter: 119 },
  { text: 'O Senhor é o meu pastor; nada me faltará.', ref: 'Salmos 23:1', bookId: '19', chapter: 23 },
  { text: 'Tudo posso naquele que me fortalece.', ref: 'Filipenses 4:13', bookId: '50', chapter: 4 },
  { text: 'Entrega o teu caminho ao Senhor, confia nele, e o mais ele fará.', ref: 'Salmos 37:5', bookId: '19', chapter: 37 },
  { text: 'Porque eu bem sei os pensamentos que tenho a vosso respeito, diz o Senhor; pensamentos de paz e não de mal, para vos dar o fim que desejais.', ref: 'Jeremias 29:11', bookId: '24', chapter: 29 },
  { text: 'Sabemos que todas as coisas cooperam para o bem daqueles que amam a Deus.', ref: 'Romanos 8:28', bookId: '45', chapter: 8 },
  { text: 'Mas os que esperam no Senhor renovam as suas forças, sobem com asas como águias.', ref: 'Isaías 40:31', bookId: '23', chapter: 40 },
  { text: 'Não te mandei eu? Sê forte e corajoso; não temas, nem te espantes, porque o Senhor, teu Deus, é contigo por onde quer que andares.', ref: 'Josué 1:9', bookId: '6', chapter: 1 },
  { text: 'Buscai, pois, em primeiro lugar, o seu reino e a sua justiça, e todas estas coisas vos serão acrescentadas.', ref: 'Mateus 6:33', bookId: '40', chapter: 6 },
  { text: 'Vinde a mim, todos os que estais cansados e sobrecarregados, e eu vos aliviarei.', ref: 'Mateus 11:28', bookId: '40', chapter: 11 },
  { text: 'A minha graça te basta, porque o poder se aperfeiçoa na fraqueza.', ref: '2 Coríntios 12:9', bookId: '47', chapter: 12 },
  { text: 'Confia no Senhor de todo o teu coração e não te estribes no teu próprio entendimento.', ref: 'Provérbios 3:5', bookId: '20', chapter: 3 },
  { text: 'Alegrai-vos na esperança, sede pacientes na tribulação, na oração, perseverantes.', ref: 'Romanos 12:12', bookId: '45', chapter: 12 },
  { text: 'Deixo-vos a paz, a minha paz vos dou; não vo-la dou como a dá o mundo. Não se turbe o vosso coração, nem se atemorize.', ref: 'João 14:27', bookId: '43', chapter: 14 },
  { text: 'O Senhor é a minha luz e a minha salvação; de quem terei medo?', ref: 'Salmos 27:1', bookId: '19', chapter: 27 },
  { text: 'Porque Deus amou ao mundo de tal maneira que deu o seu Filho unigênito, para que todo o que nele crê não pereça, mas tenha a vida eterna.', ref: 'João 3:16', bookId: '43', chapter: 3 },
  { text: 'Lançando sobre ele toda a vossa ansiedade, porque ele tem cuidado de vós.', ref: '1 Pedro 5:7', bookId: '60', chapter: 5 },
  { text: 'O choro pode durar uma noite, mas a alegria vem pela manhã.', ref: 'Salmos 30:5', bookId: '19', chapter: 30 },
  { text: 'Sede fortes e corajosos, todos vós que esperais no Senhor.', ref: 'Salmos 31:24', bookId: '19', chapter: 31 },
  { text: 'Não andeis ansiosos de coisa alguma; em tudo, porém, sejam conhecidas, diante de Deus, as vossas petições, pela oração e pela súplica, com ações de graças.', ref: 'Filipenses 4:6', bookId: '50', chapter: 4 },
  { text: 'As misericórdias do Senhor são a causa de não sermos consumidos; renovam-se cada manhã.', ref: 'Lamentações 3:22-23', bookId: '25', chapter: 3 },
  { text: 'Portanto, ide, fazei discípulos de todas as nações.', ref: 'Mateus 28:19', bookId: '40', chapter: 28 },
  { text: 'Eu sou o caminho, e a verdade, e a vida; ninguém vem ao Pai senão por mim.', ref: 'João 14:6', bookId: '43', chapter: 14 },
  { text: 'A fé é a certeza de coisas que se esperam, a convicção de fatos que se não veem.', ref: 'Hebreus 11:1', bookId: '58', chapter: 11 },
  { text: 'Deus é o nosso refúgio e fortaleza, socorro bem presente nas tribulações.', ref: 'Salmos 46:1', bookId: '19', chapter: 46 },
  { text: 'O fruto do Espírito é: amor, alegria, paz, longanimidade, benignidade, bondade, fidelidade, mansidão, domínio próprio.', ref: 'Gálatas 5:22-23', bookId: '48', chapter: 5 },
  { text: 'Permanecei em mim, e eu permanecerei em vós.', ref: 'João 15:4', bookId: '43', chapter: 15 },
  { text: 'Aquele que começou boa obra em vós há de completá-la até ao Dia de Cristo Jesus.', ref: 'Filipenses 1:6', bookId: '50', chapter: 1 },
  { text: 'Porque onde estiverem dois ou três reunidos em meu nome, ali estou no meio deles.', ref: 'Mateus 18:20', bookId: '40', chapter: 18 },
  { text: 'A palavra de Deus é viva, e eficaz, e mais cortante do que qualquer espada de dois gumes.', ref: 'Hebreus 4:12', bookId: '58', chapter: 4 },
  { text: 'Bendize, ó minha alma, ao Senhor, e não te esqueças de nem um só de seus benefícios.', ref: 'Salmos 103:2', bookId: '19', chapter: 103 },
];

export function getDailyVerse() {
  const now = new Date();
  const startOfYear = new Date(now.getFullYear(), 0, 0);
  const diff = now.getTime() - startOfYear.getTime();
  const dayOfYear = Math.floor(diff / (1000 * 60 * 60 * 24));
  return DAILY_VERSES[dayOfYear % DAILY_VERSES.length];
}
