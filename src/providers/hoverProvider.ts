import * as vscode from 'vscode';
import { getParsedDocument } from '../parser/parseCache';
import { parseAllowedExternalUri } from '../security/uriPolicy';

export class MarkdownHoverProvider implements vscode.HoverProvider {
  provideHover(
    document: vscode.TextDocument,
    position: vscode.Position,
    _token: vscode.CancellationToken
  ): vscode.ProviderResult<vscode.Hover> {
    const parsed = getParsedDocument(document);

    // Check if position is within any link
    for (const link of parsed.links) {
      const textRange = new vscode.Range(
        link.textRange.start.line - 1,
        link.textRange.start.column - 1,
        link.textRange.end.line - 1,
        link.textRange.end.column - 1
      );

      if (textRange.contains(position)) {
        const uri = parseAllowedExternalUri(link.url);
        if (!uri) {
          return null;
        }

        const markdown = new vscode.MarkdownString();
        markdown.appendMarkdown('**Link target**\n\n');
        markdown.appendCodeblock(uri.toString(), 'text');
        markdown.isTrusted = false;

        return new vscode.Hover(markdown, textRange);
      }
    }

    return null;
  }
}
