/** What tells who somebody of the room is. */
export interface Named {
  readonly id: string;
  readonly nickname: string;
}

/** What people call a friend during a match, where their connection may fall. */
export function nameOfFriend({
  nickname,
  isAway,
}: Pick<Named, "nickname"> & { readonly isAway: boolean }): string {
  return isAway ? `${nickname} (voltando…)` : nickname;
}
