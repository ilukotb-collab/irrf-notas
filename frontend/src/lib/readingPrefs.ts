// Reading preferences (font, text size, contrast and theme). Stored per browser in
// localStorage and applied as data-* attributes on <html>, which index.css maps to fonts.

export type FontChoice = "padrao" | "legivel" | "classica" | "serifada";
export type SizeChoice = "normal" | "grande" | "extra";
export type ContrastChoice = "normal" | "alto";
export type ThemeChoice = "claro" | "preto";

export interface ReadingPrefs {
  font: FontChoice;
  size: SizeChoice;
  contrast: ContrastChoice;
  theme: ThemeChoice;
}

export const FONT_OPTIONS: { value: FontChoice; label: string; hint: string }[] = [
  { value: "padrao", label: "Padrão", hint: "Plus Jakarta Sans + números mono" },
  { value: "legivel", label: "Alta legibilidade", hint: "IBM Plex Sans, letras bem distintas" },
  { value: "classica", label: "Clássica", hint: "Inter, simples e neutra" },
  { value: "serifada", label: "Serifada", hint: "Lora, estilo de livro" },
];

export const SIZE_OPTIONS: { value: SizeChoice; label: string }[] = [
  { value: "normal", label: "Normal" },
  { value: "grande", label: "Grande" },
  { value: "extra", label: "Extra grande" },
];

export const CONTRAST_OPTIONS: { value: ContrastChoice; label: string }[] = [
  { value: "normal", label: "Normal" },
  { value: "alto", label: "Alto contraste" },
];

export const THEME_OPTIONS: { value: ThemeChoice; label: string; hint: string }[] = [
  { value: "claro", label: "Claro", hint: "Fundo claro tradicional" },
  { value: "preto", label: "Preto", hint: "Fundo preto e superfícies escuras" },
];

const KEY = "notas-reading-prefs";
const DEFAULTS: ReadingPrefs = { font: "padrao", size: "normal", contrast: "normal", theme: "claro" };

export function loadReadingPrefs(): ReadingPrefs {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return DEFAULTS;
    const parsed = JSON.parse(raw) as Partial<ReadingPrefs>;
    const font = FONT_OPTIONS.some((o) => o.value === parsed.font) ? parsed.font! : DEFAULTS.font;
    const size = SIZE_OPTIONS.some((o) => o.value === parsed.size) ? parsed.size! : DEFAULTS.size;
    const contrast = CONTRAST_OPTIONS.some((o) => o.value === parsed.contrast)
      ? parsed.contrast!
      : DEFAULTS.contrast;
    const theme = THEME_OPTIONS.some((o) => o.value === parsed.theme)
      ? parsed.theme!
      : DEFAULTS.theme;
    return { font, size, contrast, theme };
  } catch {
    return DEFAULTS;
  }
}

export function applyReadingPrefs(prefs: ReadingPrefs): void {
  document.documentElement.dataset.font = prefs.font;
  document.documentElement.dataset.size = prefs.size;
  document.documentElement.dataset.contrast = prefs.contrast;
  document.documentElement.dataset.theme = prefs.theme;
  document.documentElement.classList.toggle("dark", prefs.theme === "preto");
}

export function saveReadingPrefs(prefs: ReadingPrefs): void {
  applyReadingPrefs(prefs);
  try {
    localStorage.setItem(KEY, JSON.stringify(prefs));
  } catch {
    // storage unavailable (private mode) — preference still applies for this visit
  }
}
