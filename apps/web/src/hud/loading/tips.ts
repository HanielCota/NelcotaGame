/** Each one is true with keys, with fingers and with a gamepad. */
const TIPS = [
  "Use a Defesa na hora do golpe para responder com outro.",
  "A marca no chão mostra onde o golpe do inimigo vai cair.",
  "Ninguém te segue até o rancho, e lá a vida volta inteira.",
  "Os cajus acordam quando alguém passa perto dos cajueiros.",
  "Quatro chefes com coroa guardam as trilhas da campina.",
  "Cada golpe que acerta enche a Espada do Céu.",
] as const;

/** One of them by chance, so that who comes back reads another. */
export function pickTip(): string {
  const [chance = 0] = crypto.getRandomValues(new Uint8Array(1));

  return TIPS[chance % TIPS.length] ?? TIPS[0];
}
