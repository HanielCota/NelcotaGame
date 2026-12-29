/** Each one is true with keys, with fingers and with a gamepad. */
const TIPS = [
  "Use a Defesa na hora do golpe para responder com outro.",
  "A marca no chão mostra onde o golpe do inimigo vai cair.",
  "Ninguém te segue até o rancho, e lá a vida volta inteira.",
  "Os cajus acordam quando alguém passa perto dos cajueiros.",
  "Quatro chefes com coroa guardam as trilhas da campina.",
  "Use o Furacão de novo enquanto ele gira para acabar com ele.",
  "Cada golpe que acerta enche a Espada do Céu.",
] as const;

/** The seconds of the clock choose it, so that who comes back often reads another. */
export function pickTip(): string {
  return TIPS[new Date().getSeconds() % TIPS.length] ?? TIPS[0];
}
