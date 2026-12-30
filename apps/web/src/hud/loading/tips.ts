/** Each one is true with keys, with fingers and with a gamepad. */
const TIPS = [
  "Com a Espadachim, use a Defesa na hora do golpe para responder com outro.",
  "A marca no chão mostra onde o golpe do inimigo vai cair.",
  "Ninguém te segue até o rancho, e lá a vida volta inteira.",
  "Os cajus acordam quando alguém passa perto dos cajueiros.",
  "Quatro chefes com coroa guardam as trilhas da campina.",
  "Com a Espadachim, use o Furacão de novo para ele parar de girar.",
  "O Salto do Caçador foge do inimigo e atira nele ao mesmo tempo.",
  "Com o Caçador, use os Tiros Rápidos antes de atirar em um chefe.",
  "Com o Caçador ou a Arqueira, pare para atirar: a flecha vai reta e tira mais vida.",
  "Às vezes um inimigo derruba um coração. Passe por cima dele para recuperar vida.",
  "Com a Arqueira, a Nevasca congela todos os inimigos do lugar.",
  "A Flecha Polar dói mais em quem está congelado.",
  "Cada golpe que acerta enche o golpe mais forte de todos.",
] as const;

/** The seconds of the clock choose it, so that who comes back often reads another. */
export function pickTip(): string {
  return TIPS[new Date().getSeconds() % TIPS.length] ?? TIPS[0];
}
