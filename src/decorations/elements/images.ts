import * as vscode from 'vscode';
import * as path from 'path';
import type { ImageElement } from '../../parser/types';
import type { DecorationTypes } from '../decorationTypes';
import { hasExplicitUriScheme, parseAllowedExternalUri } from '../../security/uriPolicy';
export interface ImageDecorations {
  imagePreview: vscode.DecorationOptions[];
  syntaxHidden: vscode.DecorationOptions[];
  syntaxGhost: vscode.DecorationOptions[];
}

function escapeMarkdown(value: string): string {
  return value.replace(/[\\`*_{}[\]()#+.!|-]/g, '\\$&');
}

export function createImageDecorations(
  images: ImageElement[],
  editor: vscode.TextEditor
): ImageDecorations {
  const result: ImageDecorations = {
    imagePreview: [],
    syntaxHidden: [],
    syntaxGhost: [],
  };

  const documentUri = editor.document.uri;

  for (const image of images) {
    const syntaxRange = new vscode.Range(
      image.syntaxRange.start.line - 1,
      image.syntaxRange.start.column - 1,
      image.syntaxRange.end.line - 1,
      image.syntaxRange.end.column - 1
    );

    // Resolve image path
    const imageUri = resolveImagePath(image.url, documentUri);

    // Create preview decoration with image — syntax always stays visible
    if (imageUri) {
      const hoverMessage = new vscode.MarkdownString();
      hoverMessage.appendMarkdown('**Image target**\n\n');
      hoverMessage.appendCodeblock(imageUri.toString(), 'text');

      const previewDecoration: vscode.DecorationOptions = {
        range: syntaxRange,
        renderOptions: {
          after: {
            contentIconPath: imageUri,
            width: '200px',
            height: 'auto',
          },
        },
        hoverMessage,
      };
      result.imagePreview.push(previewDecoration);
    }
  }

  return result;
}

function resolveImagePath(url: string, documentUri: vscode.Uri): vscode.Uri | null {
  const trimmedUrl = url.trim();
  if (!trimmedUrl) {
    return null;
  }

  // Handle absolute paths before scheme checks (important for Windows drive-letter paths).
  if (path.isAbsolute(trimmedUrl)) {
    return vscode.Uri.file(trimmedUrl);
  }

  // Handle remote URLs
  const remoteUri = parseAllowedExternalUri(trimmedUrl);
  if (remoteUri && (remoteUri.scheme === 'http' || remoteUri.scheme === 'https')) {
    return remoteUri;
  }

  // Reject all non-file URI schemes (e.g. command:, data:, javascript:, vscode:).
  if (hasExplicitUriScheme(trimmedUrl)) {
    return null;
  }

  // Handle relative paths - resolve relative to document
  try {
    const documentDir = path.dirname(documentUri.fsPath);
    const absolutePath = path.resolve(documentDir, trimmedUrl);
    return vscode.Uri.file(absolutePath);
  } catch {
    return null;
  }
}

export function applyImageDecorations(
  editor: vscode.TextEditor,
  types: DecorationTypes,
  decorations: ImageDecorations
): void {
  editor.setDecorations(types.imagePreview, decorations.imagePreview);
}

// Image hover provider for full-size preview
export class ImageHoverProvider implements vscode.HoverProvider {
  provideHover(
    document: vscode.TextDocument,
    position: vscode.Position,
    _token: vscode.CancellationToken
  ): vscode.ProviderResult<vscode.Hover> {
    const line = document.lineAt(position.line).text;

    // Match image syntax: ![alt](url)
    const imageRegex = /!\[([^\]]*)\]\(([^)]+)\)/g;
    let match;

    while ((match = imageRegex.exec(line)) !== null) {
      const startCol = match.index;
      const endCol = match.index + match[0].length;

      if (position.character >= startCol && position.character <= endCol) {
        const alt = match[1];
        const url = match[2];

        const imageUri = resolveImagePath(url, document.uri);
        if (imageUri) {
          const markdown = new vscode.MarkdownString();
          markdown.isTrusted = false;

          // Show full image in hover
          const safeAlt = escapeMarkdown(alt || 'Image');
          markdown.appendMarkdown(`**${safeAlt}**\n\n`);
          markdown.appendMarkdown(`![${safeAlt}](${imageUri.toString()})`);

          const range = new vscode.Range(
            position.line,
            startCol,
            position.line,
            endCol
          );

          return new vscode.Hover(markdown, range);
        }
      }
    }

    return null;
  }
}
