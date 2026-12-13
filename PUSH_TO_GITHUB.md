# Push this project to GitHub

1. Install Git (git-scm.com) and create a GitHub account.
2. On GitHub: **+ > New repository**, name it `smart-tourism`, leave README / .gitignore / license **unticked**, click Create.
3. Unzip this project, open a terminal inside the `Smart_Tourism` folder, then run:

```
git config --global user.name "Your Name"
git config --global user.email "your-github-email@example.com"

git init
git add .
git commit -m "Smart Tourism: React + Flask + SQLite"
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/smart-tourism.git
git push -u origin main
```

If asked for a password, use a Personal Access Token
(GitHub > Settings > Developer settings > Personal access tokens), not your account password.

Later changes: `git add .` then `git commit -m "message"` then `git push`.
The CI workflow in `.github/workflows/ci.yml` then runs the tests and the frontend build on every push.

`.gitignore` already excludes node_modules, the built `dist` folder, the local database and `.env`.
