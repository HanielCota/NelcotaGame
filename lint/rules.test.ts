import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { rm } from "node:fs/promises";
import { join } from "node:path";

import { codeCases } from "./code-cases";
import { safetyCases } from "./safety-cases";
import { screenCases } from "./screen-cases";
import { testingCases } from "./testing-cases";

const PROJECT_ROOT = `${import.meta.dir}/..`;

const CASES = Object.entries({ ...codeCases, ...safetyCases, ...screenCases, ...testingCases }).map(
  ([name, { rule, file = "case.ts", wrong, right }], index) => ({
    name,
    rule,
    wrong: { path: join("wrong", String(index), file), code: wrong },
    right: { path: join("right", String(index), file), code: right },
  }),
);

/* A busy computer can hold even one linter for more than the usual 5 seconds. */
const LINT_TIMEOUT_MS = 30_000;

interface FileReport {
  filePath: string;
  messages: { ruleId: string | null; message: string }[];
}

function isFileReport(value: unknown): value is FileReport {
  return (
    typeof value === "object" &&
    value !== null &&
    "filePath" in value &&
    typeof value.filePath === "string" &&
    "messages" in value &&
    Array.isArray(value.messages)
  );
}

function readReports(output: string, problem: string): FileReport[] {
  if (output.trim() === "") {
    throw new Error(`The linter gave no report: ${problem}`);
  }

  const reports: unknown = JSON.parse(output);

  if (!Array.isArray(reports) || !reports.every(isFileReport)) {
    throw new Error("The linter changed the format of its report");
  }

  return reports;
}

async function lint(folder: string): Promise<FileReport[]> {
  const linter = Bun.spawn([process.execPath, "lint", "--no-ignore", "--format=json", folder], {
    cwd: PROJECT_ROOT,
    stdout: "pipe",
    stderr: "pipe",
  });
  const [output, problem] = await Promise.all([
    new Response(linter.stdout).text(),
    new Response(linter.stderr).text(),
  ]);

  await linter.exited;

  return readReports(output, problem);
}

/* One linter for all the cases. One for each case starts more than a hundred, and they time out
   when the computer is busy. The files stay in the project so that they get its settings,
   packages and types. */
async function lintCases(folder: string): Promise<Map<string, FileReport["messages"]>> {
  const files = CASES.flatMap(({ wrong, right }) => [wrong, right]);
  await Promise.all(files.map(({ path, code }) => Bun.write(join(folder, path), code)));

  const reports = await lint(folder);
  const messagesByFile = new Map(reports.map((report) => [report.filePath, report.messages]));

  return new Map(files.map(({ path }) => [path, messagesOf(messagesByFile, join(folder, path))]));
}

function messagesOf(
  messagesByFile: Map<string, FileReport["messages"]>,
  file: string,
): FileReport["messages"] {
  const messages = messagesByFile.get(file);

  if (messages === undefined) {
    throw new Error(`The linter skipped ${file}`);
  }

  return messages;
}

describe("lint rules", () => {
  const folder = join(import.meta.dir, `.lint-cases-${crypto.randomUUID()}`);
  let messagesByCase = new Map<string, FileReport["messages"]>();

  beforeAll(async () => {
    messagesByCase = await lintCases(folder);
  }, LINT_TIMEOUT_MS);

  afterAll(async () => {
    await rm(folder, { recursive: true, force: true });
  });

  test.each(CASES)("blocks: $name", ({ rule, wrong }) => {
    const brokenRules = messagesOf(messagesByCase, wrong.path).map(({ ruleId }) => ruleId);

    expect(brokenRules.join("\n")).toContain(rule);
  });

  test.each(CASES)("accepts the right way: $name", ({ right }) => {
    expect(messagesOf(messagesByCase, right.path)).toEqual([]);
  });
});
