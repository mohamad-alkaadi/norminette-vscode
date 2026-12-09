# Publish Guide (personal, delete before pushing to GitHub)

Note: `.vscodeignore` already keeps this file out of the `.vsix`.

## 1. Create a Marketplace publisher

1. Go to https://marketplace.visualstudio.com/manage and sign in with a Microsoft account.
2. Click **Create publisher**.
3. Choose an **ID** (permanent, lowercase, no spaces, e.g. `mohamad-alkaadi`) and a display name. Submit.

## 2. Set the publisher in `package.json`

Replace the placeholder:

```json
"publisher": "your-publisher-id"
```

with your real publisher ID. Optionally add a repository so vsce stops warning:

```json
"repository": { "type": "git", "url": "https://github.com/<you>/vscode-norminette-active.git" }
```

Bump `version` (and add a CHANGELOG entry) for every new release.

## 3. Repackage

```bash
cd ~/Projects/vscode-norminette-active
npx @vscode/vsce package
```

(Add `--allow-missing-repository` if you skipped the repository field.) This creates `norminette-active-<version>.vsix`. Test it locally with `code --install-extension <file>.vsix`.

## 4a. Publish via the web portal (simplest)

1. Open https://marketplace.visualstudio.com/manage/publishers/<your-publisher-id>.
2. Click **New extension** > **Visual Studio Code**.
3. Upload the `.vsix`. Wait for verification (a few minutes), then it goes live.
4. For updates: `...` menu on the extension > **Update**, upload the new `.vsix`.

## 4b. Publish via GitHub Actions with Trusted Publishing (OIDC)

Azure DevOps global PATs are retired, so use OIDC instead of a stored token. The exact portal screens change over time, so confirm against the current docs: https://code.visualstudio.com/api/working-with-extensions/publishing-extension

1. Push the repo to GitHub (without `PUBLISH_GUIDE.md`).
2. In the Marketplace publisher management page, configure a trusted publisher / federated credential for your publisher: point it at your GitHub repo, the workflow file name (`publish.yml`) and, if offered, an environment name (e.g. `marketplace`). No secret is stored in GitHub.
3. Add `.github/workflows/publish.yml`:

```yaml
name: Publish
on:
  release:
    types: [published]
permissions:
  id-token: write   # required for OIDC
  contents: read
jobs:
  publish:
    runs-on: ubuntu-latest
    environment: marketplace
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 20 }
      - run: npm ci
      - run: npx @vscode/vsce publish --azure-credential
```

`--azure-credential` makes vsce authenticate with the federated (OIDC) identity instead of a PAT. If your setup uses `azure/login`, add that step before publishing, with your client/tenant IDs stored as repository variables.

4. Create a GitHub release to trigger it.

## 5. After publishing

- Check the listing at `https://marketplace.visualstudio.com/items?itemName=<publisher>.norminette-active`.
- Delete this file before the first `git push`.
