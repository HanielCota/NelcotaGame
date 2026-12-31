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
  "Com a Arqueira, a Nevasca congela todos os inimigos do lugar. Os chefes só ficam lentos.",
  "Com a Margot, os golpes de machado e os morcegos fazem sangrar. O Bote dói mais em quem já sangra.",
  "A Noite da Morcega libera a Revoada na hora. Chame os morcegos de novo: eles mordem com o dobro da força.",
  "Com a Maga do Eclipse, use o Selo Lunar antes: as chamas da Constelação Abissal seguem as marcas.",
  "Os chefes marcados pela Maga do Eclipse têm quatro fragmentos. Dê a volta para quebrar todos.",
  "O Eclipse Total detona todas as marcas que o feixe tocar.",
  "Fique dentro da Fogueira para recuperar vida. Ela também queima os inimigos que entram.",
  "O Manto de Brasas segura os golpes por 4 segundos e bota fogo em quem bater em você.",
  "Com a Maga da Fogueira, acerte três Fagulhas antes: a Labareda dói mais em quem está em chamas.",
  "Curar e proteger os amigos também enche o Meteoro de Lava.",
  "Com o Niri, um toque na Levitação Arcana ergue alguém: mova o mouse para levar e ataque para arremessar.",
  "Quem o Niri deixa no ar leva 30% mais dano do grupo todo. Chefe também voa.",
  "Perto das casas, o Niri também ergue caixas e barris que explodem.",
  "A Flecha Polar dói mais em quem está congelado.",
  "O Caju Bomba corre até você e explode. Derrube-o antes, ou role para longe.",
  "O círculo roxo no chão é a área do chefe. Quem sai dele deixa o chefe recuperar vida.",
  "Rolar e usar habilidades gasta fôlego, a barra amarela. Bater e correr não gastam.",
  "Quem luta de perto tem mais fôlego: a Espadachim e a Margot rolam cinco vezes seguidas.",
  "Cada golpe que acerta um inimigo enche o golpe mais forte de todos. O boneco de treino não conta.",
  "Quem cai é levado pelos dois gatos e pelo Riquinho até a fogueira da vila.",
  "Um amigo caiu? Fique 5 segundos ao lado dele, na fogueira da vila, sem levar dano.",
  "Enquanto espera no chão, vá para os lados para assistir a outro amigo.",
  "São 3 renascimentos por fase, do grupo todo. Cada volta tira 10 da vida máxima até a fase acabar.",
  "Ao lado de cada chefe há uma árvore presa. Com o chefe derrotado, bata na casca até ela estourar.",
  "Cada árvore livre acende um quarto do sol do altar. Com as quatro, suba nele para chamar o último chefe.",
  "No sol do altar, o grupo inteiro leva 5 segundos. Faltando alguém, leva 15.",
  "As moedas da fase entram na conta quando o último chefe dela cair.",
  "Enquanto alguém está caído, e até dar tempo de voltar da vila, nenhum chefe recupera vida.",
] as const;

/** The seconds of the clock choose it, so that who comes back often reads another. */
export function pickTip(): string {
  return TIPS[new Date().getSeconds() % TIPS.length] ?? TIPS[0];
}
