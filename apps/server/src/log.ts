/** One line for each thing that happened, easy to search. Never pass a ticket or the code of a room. */
export function log(event: string, details: Record<string, string | number> = {}): void {
  process.stdout.write(
    `${JSON.stringify({ time: new Date().toISOString(), event, ...details })}\n`,
  );
}
