/** Each one is true with keys, with fingers and with a gamepad. */
const TIPS = [
  "Com a Espadachim, use a Defesa na hora do golpe para responder com outro.",
  "A marca no chão mostra onde o golpe do inimigo vai cair.",
  "Ninguém te segue até o rancho, e lá a vida volta inteira.",
  "Os cajus acordam quando alguém passa perto dos cajueiros.",
  "Quatro chefes com coroa guardam as trilhas da campina.",
  "Com a Espadachim, use o Furacão de novo para ele parar de girar.",
  "Com a Arqueira, pare para atirar: a flecha vai reta e tira mais vida.",
  "Às vezes um inimigo derruba um coração. Passe por cima dele para recuperar vida.",
  "Com a Arqueira, a Nevasca congela todos os inimigos do lugar.",
  "Com a Margot, acerte o Arremesso antes: o terceiro golpe dói mais em quem está sangrando.",
  "Na Noite da Morcega, cada golpe da Margot que acerta devolve vida.",
  "Com a Maga do Eclipse, use o Selo Lunar antes: as chamas da Constelação Abissal seguem as marcas.",
  "Os chefes marcados pela Maga do Eclipse têm quatro fragmentos. Dê a volta para quebrar todos.",
  "O Eclipse Total detona todas as marcas que o feixe tocar.",
  "Fique dentro da Fogueira para recuperar vida. Ela também queima os inimigos que entram.",
  "O Manto de Brasas segura os golpes por 4 segundos e bota fogo em quem bater em você.",
  "Com a Maga da Fogueira, acerte três Fagulhas antes: a Labareda dói mais em quem está em chamas.",
  "Curar e proteger os amigos também enche o Meteoro de Lava.",
  "A Flecha Polar dói mais em quem está congelado.",
  "O Caju Bomba corre até você e explode. Derrube-o antes, ou role para longe.",
  "O círculo roxo no chão é a área do chefe. Quem sai dele deixa o chefe recuperar vida.",
  "Rolar e usar habilidades gasta fôlego, a barra amarela. Bater e correr não gastam.",
  "Cada golpe que acerta enche o golpe mais forte de todos.",
  "O altar é o sol no chão, onde fica o último chefe. É lá que quem cai renasce.",
  "Um amigo caiu? Fique 5 segundos no altar, sem levar dano, para ele voltar.",
  "São 3 renascimentos por fase, do grupo todo. Cada volta tira 10 da vida máxima até a fase acabar.",
  "As moedas da fase entram na conta quando o último chefe dela cair.",
  "Enquanto alguém está caído, nenhum chefe recupera vida.",
] as const;

/** The seconds of the clock choose it, so that who comes back often reads another. */
export function pickTip(): string {
  return TIPS[new Date().getSeconds() % TIPS.length] ?? TIPS[0];
}
