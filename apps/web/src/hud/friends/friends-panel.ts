import { findPart, setText } from "../page";
import { createInvite } from "./invite";

/** Who the person of this page plays with, during a match. */
export type Company =
  | { kind: "alone" }
  | { kind: "together"; invite: string; people: number; most: number }
  /** The connection fell. */
  | { kind: "returning" };

const ALONE = "Você está jogando só. Volte para a sala para chamar os amigos.";

/** Also shown over the game, because the window is closed most of the time. */
export const RETURNING = "A conexão caiu. Voltando para a sala…";

function describe(company: Company): string {
  switch (company.kind) {
    case "alone":
      return ALONE;
    case "returning":
      return RETURNING;
    case "together":
      return company.people === 1
        ? "Você está só na partida. Quem abrir o convite entra nela."
        : `${company.people} de ${company.most} pessoas na partida.`;
  }
}

function describeButton(company: Company): string {
  return company.kind === "together" ? `Amigos ${company.people}/${company.most}` : "Amigos";
}

/** The window of the match where people invite friends, or leave to the room. */
export function createFriendsPanel(onLeave: () => void): (company: Company) => void {
  const panel = findPart("friends");
  const button = findPart("friends-button");
  const text = findPart("friends-text");
  const leave = findPart("leave-match");
  const invite = createInvite({ box: "invite", address: "invite-address", copy: "copy-invite" });

  leave.addEventListener("click", () => {
    panel.hidePopover();
    onLeave();
  });

  return (company) => {
    setText(text, describe(company));
    setText(button, describeButton(company));
    setText(leave, company.kind === "alone" ? "Voltar para a sala" : "Sair da partida");
    invite.show(company.kind === "together" ? company.invite : null);
  };
}
