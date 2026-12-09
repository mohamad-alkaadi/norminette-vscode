import * as vscode from 'vscode';
import { execFile } from 'child_process';

const TAB_SIZE = 4;
// eslint-disable-next-line no-control-regex
const ANSI = /\u001b\[[0-9;]*m/g;
const ERROR_RE = /^Error:\s+(\S+)\s+\(line:\s*(\d+),\s*col:\s*(\d+)\):\s*(.*)$/;

let collection: vscode.DiagnosticCollection;
let output: vscode.OutputChannel;
const runId = new Map<string, number>();

export function activate(context: vscode.ExtensionContext): void {
  collection = vscode.languages.createDiagnosticCollection('norminette-active');
  output = vscode.window.createOutputChannel('Norminette Active');
  context.subscriptions.push(
    collection,
    output,
    vscode.workspace.onDidSaveTextDocument(check),
    vscode.window.onDidChangeActiveTextEditor((e) => e && check(e.document)),
    vscode.workspace.onDidCloseTextDocument((d) => collection.delete(d.uri))
  );
  if (vscode.window.activeTextEditor) {
    check(vscode.window.activeTextEditor.document);
  }
}

export function deactivate(): void {}

function isTarget(doc: vscode.TextDocument): boolean {
  return doc.uri.scheme === 'file' && !doc.isUntitled && /\.[ch]$/.test(doc.fileName);
}

// Norminette columns are visual (tabs count as 4); convert to a character index.
function toCharIndex(line: string, visualCol: number): number {
  let visual = 1;
  for (let i = 0; i < line.length; i++) {
    if (visual >= visualCol) {
      return i;
    }
    visual += line[i] === '\t' ? TAB_SIZE - ((visual - 1) % TAB_SIZE) : 1;
  }
  return line.length;
}

function check(doc: vscode.TextDocument): void {
  if (!isTarget(doc)) {
    return;
  }
  const key = doc.uri.toString();
  const id = (runId.get(key) ?? 0) + 1;
  runId.set(key, id);
  const cmd = vscode.workspace.getConfiguration('norminetteActive').get<string>('commandPath') || 'norminette';

  execFile(cmd, [doc.fileName], { maxBuffer: 10 * 1024 * 1024 }, (err, stdout, stderr) => {
    if (runId.get(key) !== id) {
      return; // a newer run superseded this one
    }
    const text = `${stdout}\n${stderr}`.replace(ANSI, '');
    if (err && (err as NodeJS.ErrnoException).code === 'ENOENT') {
      output.appendLine(`Cannot run "${cmd}". Set "norminetteActive.commandPath" to the full path of norminette.`);
      vscode.window.showWarningMessage(
        `Norminette not found ("${cmd}"). Set "norminetteActive.commandPath" in settings.`
      );
      return;
    }
    const diagnostics: vscode.Diagnostic[] = [];
    for (const raw of text.split(/\r?\n/)) {
      const m = ERROR_RE.exec(raw.trim());
      if (!m) {
        continue;
      }
      const line = Math.min(Math.max(parseInt(m[2], 10) - 1, 0), Math.max(doc.lineCount - 1, 0));
      const lineText = doc.lineAt(line).text;
      const col = toCharIndex(lineText, parseInt(m[3], 10));
      const end = col < lineText.length ? col + 1 : col;
      const d = new vscode.Diagnostic(
        new vscode.Range(line, col, line, end),
        `[${m[1]}] ${m[4].trim()}`,
        vscode.DiagnosticSeverity.Error
      );
      d.source = 'norminette';
      diagnostics.push(d);
    }
    if (diagnostics.length === 0 && err) {
      output.appendLine(text.trim() || String(err));
    }
    collection.set(doc.uri, diagnostics);
  });
}
