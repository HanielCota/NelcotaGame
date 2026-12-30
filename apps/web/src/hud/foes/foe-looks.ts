import type { EnemyKind, Phase } from "@nelcota/game";

import bombCashew from "../../../assets/portraits/bomb-cashew.webp";
import cashew from "../../../assets/portraits/cashew.webp";
import goldCashew from "../../../assets/portraits/gold-cashew.webp";
import greenNut from "../../../assets/portraits/green-nut.webp";
import kingCashew from "../../../assets/portraits/king-cashew.webp";
import moonBombCashew from "../../../assets/portraits/moon/bomb-cashew.webp";
import moonCashew from "../../../assets/portraits/moon/cashew.webp";
import moonGoldCashew from "../../../assets/portraits/moon/gold-cashew.webp";
import moonGreenNut from "../../../assets/portraits/moon/green-nut.webp";
import moonKingCashew from "../../../assets/portraits/moon/king-cashew.webp";
import moonMudCashew from "../../../assets/portraits/moon/mud-cashew.webp";
import moonQueenNut from "../../../assets/portraits/moon/queen-nut.webp";
import moonStoneCashew from "../../../assets/portraits/moon/stone-cashew.webp";
import mudCashew from "../../../assets/portraits/mud-cashew.webp";
import queenNut from "../../../assets/portraits/queen-nut.webp";
import stoneCashew from "../../../assets/portraits/stone-cashew.webp";
import sunsetBombCashew from "../../../assets/portraits/sunset/bomb-cashew.webp";
import sunsetCashew from "../../../assets/portraits/sunset/cashew.webp";
import sunsetGoldCashew from "../../../assets/portraits/sunset/gold-cashew.webp";
import sunsetGreenNut from "../../../assets/portraits/sunset/green-nut.webp";
import sunsetKingCashew from "../../../assets/portraits/sunset/king-cashew.webp";
import sunsetMudCashew from "../../../assets/portraits/sunset/mud-cashew.webp";
import sunsetQueenNut from "../../../assets/portraits/sunset/queen-nut.webp";
import sunsetStoneCashew from "../../../assets/portraits/sunset/stone-cashew.webp";

interface FoeLook {
  readonly name: string;
  readonly picture: string;
}

/** What the player calls each enemy in each phase, and its picture. */
export const FOE_LOOKS: Readonly<Record<Phase, Readonly<Record<EnemyKind, FoeLook>>>> = {
  1: {
    cashew: { name: "Caju", picture: cashew },
    greenNut: { name: "Maturi", picture: greenNut },
    bombCashew: { name: "Caju Bomba", picture: bombCashew },
    stoneCashew: { name: "Caju de Pedra", picture: stoneCashew },
    mudCashew: { name: "Caju do Brejo", picture: mudCashew },
    goldCashew: { name: "Caju Dourado", picture: goldCashew },
    queenNut: { name: "Rainha Maturi", picture: queenNut },
    kingCashew: { name: "Cajuzão", picture: kingCashew },
  },
  2: {
    cashew: { name: "Caju Tostado", picture: sunsetCashew },
    greenNut: { name: "Maturi Seco", picture: sunsetGreenNut },
    bombCashew: { name: "Caju Rojão", picture: sunsetBombCashew },
    stoneCashew: { name: "Caju de Tijolo", picture: sunsetStoneCashew },
    mudCashew: { name: "Caju de Barro", picture: sunsetMudCashew },
    goldCashew: { name: "Caju de Cobre", picture: sunsetGoldCashew },
    queenNut: { name: "Rainha de Brasa", picture: sunsetQueenNut },
    kingCashew: { name: "Cajuzão em Brasa", picture: sunsetKingCashew },
  },
  3: {
    cashew: { name: "Caju do Luar", picture: moonCashew },
    greenNut: { name: "Maturi do Sereno", picture: moonGreenNut },
    bombCashew: { name: "Caju Cometa", picture: moonBombCashew },
    stoneCashew: { name: "Caju de Cristal", picture: moonStoneCashew },
    mudCashew: { name: "Caju da Névoa", picture: moonMudCashew },
    goldCashew: { name: "Caju de Prata", picture: moonGoldCashew },
    queenNut: { name: "Rainha da Noite", picture: moonQueenNut },
    kingCashew: { name: "Cajuzão da Lua", picture: moonKingCashew },
  },
};
