/** What tells who somebody of the room is. */
export interface Named {
  readonly id: string;
  readonly nickname: string;
}

interface FriendState extends Pick<Named, "nickname"> {
  readonly isAway: boolean;
  /** On the ground, waiting for help. */
  readonly isDown: boolean;
}

/** What people call a friend during a match, where their connection or their body may fall. */
export function nameOfFriend({ nickname, isAway, isDown }: FriendState): string {
  if (isAway) {
    return `${nickname} (voltando…)`;
  }

  return isDown ? `${nickname} caiu` : nickname;
}
