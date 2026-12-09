# Norminette Active File

Runs [norminette](https://github.com/42School/norminette) **only on the file you are looking at**, never the whole workspace. Errors appear as red squiggles and in the Problems panel as `[RULE_NAME] message`.

## Features

- Checks the active `.c` / `.h` file when it is opened, when you switch to it, and when you save it.
- Ignores every other file type and unsaved (`untitled`) buffers.
- **Issues side panel**: click the list icon at the top right of the editor to open a panel beside your code listing every issue; click one to jump to it. It updates live.
- **42 header**: `Ctrl+Alt+H` (or the command *Norminette: Insert / Update 42 Header*) inserts the standard header; on a file that already has one it refreshes it. With `norminetteActive.updateHeaderOnSave` (default on) the `Updated:` line and filename refresh on every save, like vim's stdheader.
- Pinpoints each error at its exact line and column (norminette's tab-as-4 columns are converted correctly).

## Prerequisites

The `norminette` CLI must be installed and runnable:

```bash
pip install norminette   # or: pipx install norminette
norminette --version
```

## Installation

From a terminal:

```bash
code --install-extension norminette-active-0.2.1.vsix
```

Or in VS Code: open the Extensions view, click the `...` menu, choose **Install from VSIX...**, and select the file. Reload VS Code afterwards.

## Configuration

| Setting | Default | Description |
| --- | --- | --- |
| `norminetteActive.commandPath` | `"norminette"` | Command used to run norminette. |

If VS Code cannot find `norminette` on its PATH, set the full path in `settings.json`:

```json
{
  "norminetteActive.commandPath": "/home/anton/.local/bin/norminette"
}
```

Header identity (otherwise your OS user and `<user>@student.42.fr` are used):

```json
{
  "norminetteActive.username": "malkaadi",
  "norminetteActive.email": "malkaadi@student.42berlin.de"
}
```

## Make VS Code behave like vim on a 42 machine

The extension already applies these defaults to C files, but your own `settings.json` (Ctrl+Shift+P > *Open User Settings (JSON)*) wins, so set them there to be safe:

```json
{
  "editor.insertSpaces": false,
  "editor.tabSize": 4,
  "editor.detectIndentation": false,
  "editor.renderWhitespace": "boundary",
  "files.trimTrailingWhitespace": true,
  "files.insertFinalNewline": true,
  "files.eol": "\n",
  "editor.formatOnSave": false,
  "[c]": { "editor.insertSpaces": false, "editor.tabSize": 4, "editor.detectIndentation": false },
  "[cpp]": { "editor.insertSpaces": false, "editor.tabSize": 4, "editor.detectIndentation": false }
}
```

Why each matters:

- `insertSpaces: false` + `tabSize: 4`: the Tab key inserts a real tab character, shown 4 columns wide. Norminette requires tabs for indentation. `detectIndentation: false` stops VS Code from guessing spaces from a file.
- `trimTrailingWhitespace` and `insertFinalNewline`: avoid the trailing space and missing-newline errors.
- `files.eol: "\n"`: Unix line endings.
- `formatOnSave: false`: don't let a generic formatter (clang-format etc.) break the norm.
- `[cpp]`: VS Code treats `.h` files as C++ when the C/C++ extension is installed.

You can also check the bottom-right status bar: it should read `Tab Size: 4` (not `Spaces`). Click it to change it for the current file.

Note: these settings only affect what you type from now on. A file already indented with spaces keeps them until you run `Ctrl+Shift+P` > *Convert Indentation to Tabs*, and norminette checks the **saved** file, so save (`Ctrl+S`) to refresh the errors.

### Vim keybindings

Install the **Vim** extension (`vscodevim.vim`) for modal editing. To get a header key like `F1` (stdheader's default in 42 vim), add to `settings.json`:

```json
{
  "vim.normalModeKeyBindingsNonRecursive": [
    { "before": ["<F1>"], "commands": ["norminetteActive.insertHeader"] }
  ],
  "vim.insertModeKeyBindingsNonRecursive": [
    { "before": ["<F1>"], "commands": ["norminetteActive.insertHeader"] }
  ],
  "vim.useSystemClipboard": true,
  "vim.handleKeys": { "<C-a>": false }
}
```

(`F1` normally opens VS Code's command palette; with these bindings the Vim extension takes it first in editor focus. Use `Ctrl+Alt+H` otherwise.) Tabs typed in insert mode follow the settings above, so `>>` and `<<` indent with real tabs too.

## License

MIT
