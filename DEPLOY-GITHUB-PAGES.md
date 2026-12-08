# Publish Cozy Cookery on GitHub Pages

The project is prepared to deploy from the `main` branch with the included GitHub Actions workflow at `.github/workflows/deploy.yml`.

## 1. Create the GitHub repository

Create/sign into a GitHub account, then make a **public** repository named `cozy-cookery`. Do not initialize it with a README, license, or `.gitignore`—the project already has files to push.

## 2. Push these project files

On your computer, unzip this project folder, open a terminal in it, then run (replace `YOUR-USERNAME`):

```sh
git init -b main
git add .
git commit -m "Initial Cozy Cookery prototype"
git remote add origin https://github.com/YOUR-USERNAME/cozy-cookery.git
git push -u origin main
```

If Git asks you to authenticate, complete its browser sign-in prompt. Do not paste a password or access token into chat.

## 3. Enable Pages deployment

In the repository, open **Settings → Pages**. Under **Build and deployment**, set **Source** to **GitHub Actions**. The included workflow then builds the game and deploys it whenever you push to `main` (or when you manually run the workflow).

When the workflow completes, GitHub shows the live URL under **Settings → Pages** and in the workflow's deployment environment. For a repo named `cozy-cookery`, it will generally look like `https://YOUR-USERNAME.github.io/cozy-cookery/`.
