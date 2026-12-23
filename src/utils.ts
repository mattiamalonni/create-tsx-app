import { execFile, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';

export const PACKAGE_MANAGERS = ['npm', 'pnpm', 'yarn', 'bun'] as const;
export type PackageManager = (typeof PACKAGE_MANAGERS)[number];

/** On Windows, package managers are scripts that only a shell can run. Their arguments are always ours. */
const needsShell = (command: string): boolean => process.platform === 'win32' && (PACKAGE_MANAGERS as readonly string[]).includes(command);

export function formatTargetDir(targetDir: string): string {
  const trimmed = targetDir.trim();
  return trimmed.replace(/[/\\]+$/, '') || trimmed;
}

export function toValidPackageName(projectName?: string, projectDir?: string): string {
  const name = projectName || path.basename(path.resolve(projectDir ?? process.cwd()));

  return (
    name
      .normalize('NFKD')
      .replace(/\p{Diacritic}/gu, '')
      .trim()
      .toLowerCase()
      .replace(/[^a-z\d]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 214) || 'tsx-app'
  );
}

export function isDirEmpty(dir: string): boolean {
  if (!fs.existsSync(dir)) return true;
  return fs.readdirSync(dir).every((file) => file === '.git');
}

export function emptyDir(dir: string): void {
  if (!fs.existsSync(dir)) return;
  for (const file of fs.readdirSync(dir)) {
    // Preserve an existing repository when the user asks to overwrite.
    if (file === '.git') continue;
    fs.rmSync(path.resolve(dir, file), { recursive: true, force: true });
  }
}

/** Follows the symbolic links, also of a path whose last part does not exist yet. */
function toRealPath(target: string): string {
  if (fs.existsSync(target)) return fs.realpathSync.native(target);
  const parent = path.dirname(target);
  return parent === target ? target : path.join(toRealPath(parent), path.basename(target));
}

/** Whether a path is a directory, or something inside it. */
export function isInside(target: string, dir: string): boolean {
  const relative = path.relative(toRealPath(dir), toRealPath(target));
  return relative === '' || (!relative.startsWith(`..${path.sep}`) && relative !== '..' && !path.isAbsolute(relative));
}

export function writeFile(file: string, content: string | Buffer): void {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content);
}

/** Runs a program and returns what it prints. */
export function run(command: string, args: readonly string[], cwd?: string): string {
  return execFileSync(command, args, { cwd, shell: needsShell(command), stdio: 'pipe', encoding: 'utf-8' }).trim();
}

/** The same without blocking, so the spinner can move. */
export async function runAsync(command: string, args: readonly string[], cwd: string): Promise<void> {
  await promisify(execFile)(command, args, { cwd, shell: needsShell(command), maxBuffer: 64 * 1024 * 1024 });
}

/** Returns the version of a program, or undefined if it is not installed. */
export function getVersion(command: string): string | undefined {
  try {
    return run(command, ['--version']);
  } catch {
    return undefined;
  }
}

/** Returns the package manager that is running this command, such as pnpm for `pnpm create`. */
export function detectPackageManager(userAgent = process.env.npm_config_user_agent): PackageManager {
  // Such as "pnpm/10.1.0 npm/? node/v22.18.0 darwin arm64"
  const name = userAgent?.split('/')[0];
  return PACKAGE_MANAGERS.find((manager) => manager === name) ?? 'npm';
}
