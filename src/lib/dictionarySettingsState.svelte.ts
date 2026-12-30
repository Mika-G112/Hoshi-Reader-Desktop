import { invoke } from "@tauri-apps/api/core";
import { dictConfig } from "./dictConfig.svelte";

export type DictionaryType = "term" | "frequency" | "pitch" | "kanji";
export type DictionaryCategory = "none" | "monolingual" | "bilingual" | "exclude";

export type DictionaryInfo = {
  title: string;
  revision: string;
  fileName: string;
  isEnabled: boolean;
  order: number;
  category: DictionaryCategory;
  isUpdatable: boolean;
};

type DictionaryLists = {
  term: DictionaryInfo[];
  frequency: DictionaryInfo[];
  pitch: DictionaryInfo[];
  kanji: DictionaryInfo[];
};

export class DictionarySettingsState {
  selected = $state<DictionaryType>("term");
  importing = $state(false);
  error = $state("");
  downloadingStrokeOrderFont = $state(false);
  hasStrokeOrderFont = $state(false);
  cssFonts = $state<string[]>([]);

  local = $state<DictionaryLists>({ term: [], frequency: [], pitch: [], kanji: [] });
  hachidori = $state<DictionaryLists | null>(null);
  connectingHachidori = $state(false);
  shown = $derived(
    dictConfig.useHachidori
      ? (this.hachidori ?? { term: [], frequency: [], pitch: [], kanji: [] })
      : this.local,
  );
  termTitles = $derived(this.shown.term.map((dict) => dict.title));

  async refresh() {
    this.local = await invoke<DictionaryLists>("list_dictionaries");
  }

  async refreshHachidori() {
    this.connectingHachidori = true;
    this.hachidori = await invoke<DictionaryLists | null>("list_hachidori_dictionaries");
    this.connectingHachidori = false;
  }
}
