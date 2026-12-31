import { parse } from "postcss";

import { listProject } from "./folders";

/* Checks the rules of .claude/rules/design.md and frontend.md that CSS can break. */

export const MIN_TEXT_PX = 14;
const PX_PER_REM = 16;

// The first version of the ferry came before the rules and stays only for comparison.
const IGNORED_STYLES = new Set(["examples/ferry-booking/style.css"]);

export interface Style {
  file: string;
  text: string;
}

interface Declaration {
  line: number;
  explained: boolean;
  file: string;
  name: string;
  value: string;
}

export async function readStyles(root: string): Promise<Style[]> {
  const paths = await listProject(root);
  const files = paths.filter((path) => path.endsWith(".css") && !IGNORED_STYLES.has(path));

  return Promise.all(
    files.map(async (file) => ({ file, text: await Bun.file(`${root}/${file}`).text() })),
  );
}

function declarationsOf({ file, text }: Style): Declaration[] {
  const sheet = parse(text, { from: file });
  const comments = new Set<number>();
  const declarations: Declaration[] = [];

  sheet.walkComments(({ source, text: reason }) => {
    if (source?.start !== undefined && reason.trim() !== "") {
      comments.add(source.start.line);
    }
  });

  sheet.walkDecls(({ prop, value, source }) => {
    const line = source?.start?.line ?? 1;

    declarations.push({
      file,
      line,
      name: prop.startsWith("--") ? prop : prop.toLowerCase(),
      value,
      explained: comments.has(line),
    });
  });

  return declarations;
}

function tokensIn(value: string): string[] {
  return [...value.matchAll(/var\(\s*(--[\w-]+)/g)].map(([, name = ""]) => name);
}

// In clamp(), the first size is the smallest one. A size in "em" depends on the parent.
function smallestPxOf(value: string): number | null {
  const [, size = "", unit = ""] = /^(?:clamp\(\s*)?([\d.]+)(px|rem)\b/.exec(value) ?? [];

  if (size === "") {
    return null;
  }

  return Number(size) * (unit === "rem" ? PX_PER_REM : 1);
}

function findSmallTexts(declarations: Declaration[]): string[] {
  const textSizes = declarations.filter(({ name }) => name === "font-size");
  const sizeTokens = new Set(textSizes.flatMap(({ value }) => tokensIn(value)));

  return declarations
    .filter(({ name }) => name === "font-size" || sizeTokens.has(name))
    .filter(({ value }) => (smallestPxOf(value) ?? MIN_TEXT_PX) < MIN_TEXT_PX)
    .map(({ file, name, value }) => `${file}: ${name}: ${value} is below ${MIN_TEXT_PX}px`);
}

function findHiddenFocus({ name, value, file, line, explained }: Declaration): string[] {
  if (explained || !/^outline(?:-style|-width)?$/.test(name) || !/^(?:none|0)\b/i.test(value)) {
    return [];
  }

  return [`${file}:${line}: keep the focus visible, or write the reason on the same line`];
}

export function findStyleProblems(styles: Style[]): string[] {
  const declarations = styles.flatMap(declarationsOf);

  return [...declarations.flatMap(findHiddenFocus), ...findSmallTexts(declarations)];
}
