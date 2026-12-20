"""Run once with Python 3 and an authenticated GitHub CLI."""

from pathlib import Path
import subprocess
import tempfile

owner = "lifenghenggit"
repo = owner + "/CatStreetKing-demo"
source = Path(__file__).resolve().parent / "demo"

def run(*args, cwd=None):
    return subprocess.check_output(args, cwd=cwd, text=True).strip()

if run("gh", "api", "user", "--jq", ".login") != owner:
    raise SystemExit("请先在 gh 中切换至 " + owner)

with tempfile.TemporaryDirectory() as folder:
    def git(*args):
        return run("git", *args, cwd=folder)

    git("init", "-b", "main")
    for name in ("index.html", "config.js", "app.js", "rules.js", "LICENSE.txt"):
        (Path(folder) / name).write_bytes((source / name).read_bytes())
    (Path(folder) / ".nojekyll").touch()
    git("add", ".")
    git("-c", "user.name="+owner, "-c", "user.email="+owner+"@users.noreply.github.com",
        "commit", "-m", "发布猫街King个人试玩版")
    run("gh", "repo", "create", repo, "--public")
    git("-c", "credential.helper=", "-c", "credential.helper=!gh auth git-credential",
        "push", "https://github.com/"+repo+".git", "main")
    print(run("gh", "api", "repos/"+repo+"/pages", "-X", "POST",
              "-f", "source[branch]=main", "-f", "source[path]=/", "--jq", ".html_url"))
