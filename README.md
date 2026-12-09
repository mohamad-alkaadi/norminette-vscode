# Norminette Active File

Runs [norminette](https://github.com/42School/norminette) **only on the file you are looking at**, never the whole workspace. Errors appear as red squiggles and in the Problems panel as `[RULE_NAME] message`.

## Features

- Checks the active `.c` / `.h` file when it is opened, when you switch to it, and when you save it.
- Ignores every other file type and unsaved (`untitled`) buffers.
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
code --install-extension norminette-active-0.1.0.vsix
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

## License

MIT
