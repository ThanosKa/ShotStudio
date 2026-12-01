/* oxlint-disable no-console -- the one place logs reach the Workers runtime */

const LEVEL = /"level":"(\w+)"/;

export function writeLineToConsole(line: string): void {
  const text = line.trimEnd();
  const level = LEVEL.exec(text)?.[1];
  if (level === "fatal" || level === "error") console.error(text);
  else if (level === "warn") console.warn(text);
  else console.log(text);
}
