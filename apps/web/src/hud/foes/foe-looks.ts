import type { EnemyKind } from "@nelcota/game";

import cashew from "../../../assets/portraits/cashew.webp";
import goldCashew from "../../../assets/portraits/gold-cashew.webp";
import greenNut from "../../../assets/portraits/green-nut.webp";
import kingCashew from "../../../assets/portraits/king-cashew.webp";
import mudCashew from "../../../assets/portraits/mud-cashew.webp";
import queenNut from "../../../assets/portraits/queen-nut.webp";
import stoneCashew from "../../../assets/portraits/stone-cashew.webp";

/** What the player calls each enemy, and its picture. */
export const FOE_LOOKS: Readonly<Record<EnemyKind, { name: string; picture: string }>> = {
  cashew: { name: "Caju", picture: cashew },
  greenNut: { name: "Maturi", picture: greenNut },
  stoneCashew: { name: "Caju de Pedra", picture: stoneCashew },
  mudCashew: { name: "Caju do Brejo", picture: mudCashew },
  goldCashew: { name: "Caju Dourado", picture: goldCashew },
  queenNut: { name: "Rainha Maturi", picture: queenNut },
  kingCashew: { name: "Cajuzão", picture: kingCashew },
};
