/** Who may play. Only the accounts know it, and the rooms ask here. */
export interface Players {
  /** The id of the account that the request is signed in to. Null when there is none. */
  find: (request: Request) => Promise<string | null>;
  /** The name of now, which the person may change at any moment. Null after the account was deleted. */
  readName: (id: string) => string | null;
}
