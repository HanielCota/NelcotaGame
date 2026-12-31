import { MAX_EMAIL, readNickname, readPassword, readUsername } from "@nelcota/protocol";
import { APIError, createAuthMiddleware, getSessionFromCtx } from "better-auth/api";

/** What changes in an account. Better Auth sends the fields that stay as they are without a value. */
interface UserChange {
  name?: unknown;
  username?: unknown;
  email?: unknown;
  image?: unknown;
}

function refuse(code: string): APIError {
  return new APIError("BAD_REQUEST", { code });
}

/** The name is what the friends see. Nobody chooses a picture, because the game shows none. */
export function checkUserChange<Change extends UserChange>(change: Change): { data: Change } {
  const { name, username, email, image } = change;

  if (image !== undefined) {
    throw refuse("INVALID_IMAGE");
  }

  if (username !== undefined && readUsername(username) === null) {
    throw refuse("INVALID_USERNAME");
  }

  if (email !== undefined && (typeof email !== "string" || email.length > MAX_EMAIL)) {
    throw refuse("INVALID_EMAIL");
  }

  if (name === undefined) {
    return { data: change };
  }

  const nickname = readNickname(name);

  if (nickname === null) {
    throw refuse("INVALID_NAME");
  }

  return { data: { ...change, name: nickname } };
}

const PASSWORD_PATHS = new Set(["/change-email", "/delete-user"]);

/** What somebody could use to take the account from its owner. The new password asks for the old one by itself. */
function needsPassword(path: string, form: object): boolean {
  return PASSWORD_PATHS.has(path) || (path === "/update-user" && "username" in form);
}

function readForm(body: unknown): object {
  return typeof body === "object" && body !== null ? body : {};
}

/** Better Auth does not ask for the password to change the email or the username. */
export const askForPassword = createAuthMiddleware(async (context) => {
  const form = readForm(context.body);

  if (context.path === "/change-password") {
    return { context: { body: { ...form, revokeOtherSessions: true } } };
  }

  if (!needsPassword(context.path, form)) {
    return;
  }

  const session = await getSessionFromCtx(context);

  if (session === null) {
    throw new APIError("UNAUTHORIZED");
  }

  const { internalAdapter, password } = context.context;
  const account = await internalAdapter.findCredentialAccount(session.user.id);
  const hash = account?.password ?? "";
  const typed = "password" in form ? readPassword(form.password) : null;

  if (hash === "" || typed === null || !(await password.verify({ hash, password: typed }))) {
    throw refuse("INVALID_PASSWORD");
  }
});
