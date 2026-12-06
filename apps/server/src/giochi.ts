import type { GiocoOnline } from "@gdt/engine";
import { burracoOnline } from "@gdt/burraco/online";
import { impostoreOnline } from "@gdt/impostore/online";
import { lupusOnline } from "@gdt/lupus/online";
import { trisOnline } from "@gdt/tic-tac-toe/online";
import { scopaOnline } from "@gdt/scopa/online";
import { ultimaOnline } from "@gdt/ultima/online";

/**
 * I giochi che il server sa ospitare, per `id`. Per aggiungerne uno: un modulo
 * `games/<gioco>/src/online` che esporta un `GiocoOnline`, poi una riga qui.
 */
/** Ogni gioco ha i suoi tipi: il server non li guarda. */
export type GiocoQualsiasi = GiocoOnline<any, any, any>;

export const GIOCHI_ONLINE: Readonly<Record<string, GiocoQualsiasi>> = {
  [impostoreOnline.id]: impostoreOnline,
  [trisOnline.id]: trisOnline,
  [scopaOnline.id]: scopaOnline,
  [ultimaOnline.id]: ultimaOnline,
  [burracoOnline.id]: burracoOnline,
  [lupusOnline.id]: lupusOnline,
};

/** Il gioco con questo id; quello predefinito (Impostore) se manca, per i client di prima. */
export function giocoOnline(id: unknown): GiocoQualsiasi {
  const g = GIOCHI_ONLINE[typeof id === "string" ? id : "impostore"];
  if (!g) throw new Error("giocoNonDisponibile");
  return g;
}
