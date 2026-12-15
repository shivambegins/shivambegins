# Profile cards

Edit [config.json](config.json) for the name, initials, location, introduction, demo links, bio, stack, four projects, featured pull request and contact links. The short hashes in the bio are generated from the text of each entry. They are decorative and do not refer to repository commits.

The featured patch compares the path a test receives before and after the proposed change. Each refresh checks the status of that specific pull request on GitHub. If the lookup fails or the author differs, the renderer leaves out the status and keeps the link.

## Preview

From the repository root with Node.js 24, run the following commands.

```sh
npm ci --ignore-scripts
npm run fetch
npm run preview
npm test
```

Open `preview.html` for both themes. The renderer embeds a subset of JetBrains Mono and uses CSS animation. Reduced motion shows the finished cards. The font license is in [FONT-LICENSE.txt](../FONT-LICENSE.txt).

Without a GitHub token, the fetch step leaves any existing snapshot alone. If no snapshot exists locally, the renderer labels its examples as sample data. Never commit a token or the cached snapshot.

## Updates

[Profile cards](../.github/workflows/profile-cards.yml) runs daily at 02:17 UTC, on relevant pushes to main and on manual dispatch. A failed fetch or validation leaves the published profile intact. The workflow commits only generated cards and the root README when something changes.

Commit, pull request and issue counts use the contribution calendar period. Language shares, stars and repository counts cover public, non-fork repositories owned by this account. Each language square represents one percentage point after rounding. A current streak can end yesterday while today is in progress.
