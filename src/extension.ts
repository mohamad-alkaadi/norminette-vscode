import * as vscode from 'vscode';
import { execFile } from 'child_process';
import * as os from 'os';
import * as path from 'path';
import { buildHeader, hasHeader, refreshHeader, HEADER_LINES } from './header';

const TAB_SIZE = 4;
// eslint-disable-next-line no-control-regex
const ANSI = /\u001b\[[0-9;]*m/g;
const ERROR_RE = /^Error:\s+(\S+)\s+\(line:\s*(\d+),\s*col:\s*(\d+)\):\s*(.*)$/;

let panelDoc: vscode.TextDocument | undefined;
let panel: vscode.WebviewPanel | undefined;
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
    vscode.workspace.onWillSaveTextDocument(updateHeaderOnSave),
    vscode.window.onDidChangeActiveTextEditor((e) => e && check(e.document)),
    vscode.languages.onDidChangeDiagnostics(() => renderPanel()),
    vscode.commands.registerCommand('norminetteActive.insertHeader', insertHeader),
    vscode.commands.registerCommand('norminetteActive.showIssues', () => showPanel(context)),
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
  panelDoc = doc;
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

// ---------- 42 header ----------

function identity(): { user: string; email: string } {
  const cfg = vscode.workspace.getConfiguration('norminetteActive');
  const user = cfg.get<string>('username') || process.env.USER || os.userInfo().username;
  const email = cfg.get<string>('email') || `${user}@student.42.fr`;
  return { user, email };
}

function docLines(doc: vscode.TextDocument): string[] {
  const out: string[] = [];
  for (let i = 0; i < Math.min(doc.lineCount, HEADER_LINES); i++) {
    out.push(doc.lineAt(i).text);
  }
  return out;
}

function insertHeader(): void {
  const editor = vscode.window.activeTextEditor;
  if (!editor || !isTarget(editor.document)) {
    vscode.window.showWarningMessage('Open a saved .c or .h file to generate a 42 header.');
    return;
  }
  const doc = editor.document;
  const { user, email } = identity();
  const filename = path.basename(doc.fileName);
  const lines = docLines(doc);
  editor.edit((eb) => {
    if (hasHeader(lines)) {
      // Existing header: refresh filename and "Updated" lines, keep creation data.
      const r = refreshHeader(lines, filename, user);
      eb.replace(doc.lineAt(3).range, r.filenameLine);
      eb.replace(doc.lineAt(8).range, r.updatedLine);
    } else {
      const header = buildHeader({ filename, user, email }).join('\n');
      eb.insert(new vscode.Position(0, 0), header + '\n\n');
    }
  });
}

function updateHeaderOnSave(e: vscode.TextDocumentWillSaveEvent): void {
  const doc = e.document;
  if (!isTarget(doc) || !vscode.workspace.getConfiguration('norminetteActive').get<boolean>('updateHeaderOnSave')) {
    return;
  }
  const lines = docLines(doc);
  if (!hasHeader(lines)) {
    return;
  }
  const { user } = identity();
  const r = refreshHeader(lines, path.basename(doc.fileName), user);
  const edits: vscode.TextEdit[] = [];
  if (lines[3] !== r.filenameLine) {
    edits.push(vscode.TextEdit.replace(doc.lineAt(3).range, r.filenameLine));
  }
  if (lines[8] !== r.updatedLine) {
    edits.push(vscode.TextEdit.replace(doc.lineAt(8).range, r.updatedLine));
  }
  e.waitUntil(Promise.resolve(edits));
}

// ---------- issues side panel ----------

function showPanel(context: vscode.ExtensionContext): void {
  const active = vscode.window.activeTextEditor?.document;
  if (active && isTarget(active)) {
    panelDoc = active;
  }
  if (!panel) {
    panel = vscode.window.createWebviewPanel(
      'norminetteIssues',
      'Norminette Issues',
      { viewColumn: vscode.ViewColumn.Beside, preserveFocus: true },
      { enableScripts: true }
    );
    panel.onDidDispose(() => (panel = undefined), null, context.subscriptions);
    panel.webview.onDidReceiveMessage(
      async (m: { line: number; col: number }) => {
        if (!panelDoc) {
          return;
        }
        const visible = vscode.window.visibleTextEditors.find((x) => x.document === panelDoc);
        const pos = new vscode.Position(m.line, m.col);
        await vscode.window.showTextDocument(panelDoc, {
          viewColumn: visible?.viewColumn,
          selection: new vscode.Range(pos, pos),
        });
      },
      null,
      context.subscriptions
    );
  } else {
    panel.reveal(undefined, true);
  }
  renderPanel();
}

function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));
}

function renderPanel(): void {
  if (!panel) {
    return;
  }
  const doc = panelDoc;
  const diags = doc ? [...(collection.get(doc.uri) ?? [])].sort((a, b) => a.range.start.line - b.range.start.line || a.range.start.character - b.range.start.character) : [];
  const nonce = Math.random().toString(36).slice(2);
  const rows = diags
    .map((d) => {
      const m = /^\[([^\]]+)\]\s*(.*)$/.exec(d.message);
      return `<li data-line="${d.range.start.line}" data-col="${d.range.start.character}">` +
        `<span class="pos">${d.range.start.line + 1}:${d.range.start.character + 1}</span>` +
        `<span class="rule">${esc(m ? m[1] : '')}</span><span class="msg">${esc(m ? m[2] : d.message)}</span></li>`;
    })
    .join('');
  const title = doc ? esc(path.basename(doc.fileName)) : 'No file';
  panel.webview.html = `<!DOCTYPE html><html><head><meta charset="UTF-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'nonce-${nonce}';">
<style>
body{font-family:var(--vscode-font-family);color:var(--vscode-foreground);padding:8px}
h3{margin:0 0 8px} ul{list-style:none;padding:0;margin:0}
li{display:flex;gap:10px;padding:4px 6px;cursor:pointer;border-radius:3px}
li:hover{background:var(--vscode-list-hoverBackground)}
.pos{opacity:.7;min-width:56px}.rule{color:var(--vscode-errorForeground);font-weight:600;min-width:170px}
.ok{color:var(--vscode-testing-iconPassed,#3fb950)}
</style></head><body>
<h3>${title} &mdash; ${diags.length} issue${diags.length === 1 ? '' : 's'}</h3>
${diags.length ? `<ul>${rows}</ul>` : '<p class="ok">Norminette: OK (or not checked yet)</p>'}
<script nonce="${nonce}">
const vscode=acquireVsCodeApi();
document.querySelectorAll('li').forEach(li=>li.addEventListener('click',()=>vscode.postMessage({line:+li.dataset.line,col:+li.dataset.col})));
</script></body></html>`;
}
