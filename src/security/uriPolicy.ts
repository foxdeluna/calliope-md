import * as vscode from 'vscode';

const ALLOWED_EXTERNAL_SCHEMES = new Set(['http', 'https', 'mailto']);

export function parseAllowedExternalUri(rawUrl: string): vscode.Uri | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return null;
  }

  let parsed: vscode.Uri;
  try {
    parsed = vscode.Uri.parse(trimmed);
  } catch {
    return null;
  }

  const scheme = parsed.scheme.toLowerCase();
  if (!ALLOWED_EXTERNAL_SCHEMES.has(scheme)) {
    return null;
  }

  // Network URLs should include a host; malformed values like "https:foo" are rejected.
  if ((scheme === 'http' || scheme === 'https') && !parsed.authority) {
    return null;
  }

  return parsed;
}

export function hasExplicitUriScheme(value: string): boolean {
  return /^[A-Za-z][A-Za-z0-9+.-]*:/.test(value);
}
