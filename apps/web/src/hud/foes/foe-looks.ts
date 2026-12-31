import type { EnemyKind, Phase } from "@nelcota/game";

import goldCashew from "../../../assets/portraits/bosses/dew/gold-cashew.webp";
import kingCashew from "../../../assets/portraits/bosses/dew/king-cashew.webp";
import mudCashew from "../../../assets/portraits/bosses/dew/mud-cashew.webp";
import queenNut from "../../../assets/portraits/bosses/dew/queen-nut.webp";
import stoneCashew from "../../../assets/portraits/bosses/dew/stone-cashew.webp";
import moonGoldCashew from "../../../assets/portraits/bosses/moon/gold-cashew.webp";
import moonKingCashew from "../../../assets/portraits/bosses/moon/king-cashew.webp";
import moonMudCashew from "../../../assets/portraits/bosses/moon/mud-cashew.webp";
import moonQueenNut from "../../../assets/portraits/bosses/moon/queen-nut.webp";
import moonStoneCashew from "../../../assets/portraits/bosses/moon/stone-cashew.webp";
import sunsetGoldCashew from "../../../assets/portraits/bosses/sunset/gold-cashew.webp";
import sunsetKingCashew from "../../../assets/portraits/bosses/sunset/king-cashew.webp";
import sunsetMudCashew from "../../../assets/portraits/bosses/sunset/mud-cashew.webp";
import sunsetQueenNut from "../../../assets/portraits/bosses/sunset/queen-nut.webp";
import sunsetStoneCashew from "../../../assets/portraits/bosses/sunset/stone-cashew.webp";
import bombCashew from "../../../assets/portraits/fruits/dew/bomb-cashew.webp";
import cashew from "../../../assets/portraits/fruits/dew/cashew.webp";
import greenNut from "../../../assets/portraits/fruits/dew/green-nut.webp";
import healerNut from "../../../assets/portraits/fruits/dew/healer-nut.webp";
import rollerCashew from "../../../assets/portraits/fruits/dew/roller-cashew.webp";
import shieldCashew from "../../../assets/portraits/fruits/dew/shield-cashew.webp";
import thornNut from "../../../assets/portraits/fruits/dew/thorn-nut.webp";
import moonBombCashew from "../../../assets/portraits/fruits/moon/bomb-cashew.webp";
import moonCashew from "../../../assets/portraits/fruits/moon/cashew.webp";
import moonGreenNut from "../../../assets/portraits/fruits/moon/green-nut.webp";
import moonHealerNut from "../../../assets/portraits/fruits/moon/healer-nut.webp";
import moonRollerCashew from "../../../assets/portraits/fruits/moon/roller-cashew.webp";
import moonShieldCashew from "../../../assets/portraits/fruits/moon/shield-cashew.webp";
import moonThornNut from "../../../assets/portraits/fruits/moon/thorn-nut.webp";
import sunsetBombCashew from "../../../assets/portraits/fruits/sunset/bomb-cashew.webp";
import sunsetCashew from "../../../assets/portraits/fruits/sunset/cashew.webp";
import sunsetGreenNut from "../../../assets/portraits/fruits/sunset/green-nut.webp";
import sunsetHealerNut from "../../../assets/portraits/fruits/sunset/healer-nut.webp";
import sunsetRollerCashew from "../../../assets/portraits/fruits/sunset/roller-cashew.webp";
import sunsetShieldCashew from "../../../assets/portraits/fruits/sunset/shield-cashew.webp";
import sunsetThornNut from "../../../assets/portraits/fruits/sunset/thorn-nut.webp";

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
    shieldCashew: { name: "Caju Escudeiro", picture: shieldCashew },
    rollerCashew: { name: "Caju Rolador", picture: rollerCashew },
    thornNut: { name: "Maturi Espinhento", picture: thornNut },
    healerNut: { name: "Maturi Curandeiro", picture: healerNut },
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
    shieldCashew: { name: "Caju Encouraçado", picture: sunsetShieldCashew },
    rollerCashew: { name: "Caju Brasa Rolante", picture: sunsetRollerCashew },
    thornNut: { name: "Maturi Farpado", picture: sunsetThornNut },
    healerNut: { name: "Maturi Benzedor", picture: sunsetHealerNut },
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
    shieldCashew: { name: "Caju Sentinela", picture: moonShieldCashew },
    rollerCashew: { name: "Caju Pedra Lunar", picture: moonRollerCashew },
    thornNut: { name: "Maturi Ouriço", picture: moonThornNut },
    healerNut: { name: "Maturi Alento", picture: moonHealerNut },
    stoneCashew: { name: "Caju de Cristal", picture: moonStoneCashew },
    mudCashew: { name: "Caju da Névoa", picture: moonMudCashew },
    goldCashew: { name: "Caju de Prata", picture: moonGoldCashew },
    queenNut: { name: "Rainha da Noite", picture: moonQueenNut },
    kingCashew: { name: "Cajuzão da Lua", picture: moonKingCashew },
  },
};
