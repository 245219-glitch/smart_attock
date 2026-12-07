# Push this project to GitHub

1. Install Git (git-scm.com) and create a GitHub account.
2. On GitHub: **+ > New repository**, name it `smart-attock`, leave README / .gitignore / license **unticked**, click Create.
3. Unzip this project, open a terminal inside the `smart_attock_react` folder, then run:

```
git config --global user.name "Your Name"
git config --global user.email "your-github-email@example.com"

git init
git add .
git commit -m "Smart Attock: React + Flask + SQLite"
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/smart-attock.git
git push -u origin main
```

If asked for a password, use a Personal Access Token
(GitHub > Settings > Developer settings > Personal access tokens), not your account password.

Later changes: `git add .` then `git commit -m "message"` then `git push`.

`.gitignore` already excludes node_modules, the built `dist` folder, the local database and `.env`.
