# Launch scripts

Three scripts, meant to sit in a `scripts/` folder next to `backend/` and
`frontend/`:

```
proj/
  backend/
  frontend/
  scripts/
    start-backend.ps1
    start-frontend.ps1
    start-all.ps1
```

- **`start-all.ps1`** — the one you actually want day to day. Opens the
  backend and frontend each in their own window and opens your browser once
  they're likely ready.
- **`start-backend.ps1`** / **`start-frontend.ps1`** — run individually if
  you only need one, or if something's broken and you want to see that
  service's output without the other window in the way.

All three auto-detect the project layout via their own location, so it
doesn't matter what you rename the outer `proj` folder to — as long as
`scripts/`, `backend/`, and `frontend/` stay siblings.

## First-time setup

From the `scripts/` folder, in PowerShell:

```powershell
.\start-all.ps1
```

First run installs the Python venv + pip packages and the npm packages —
that can take a minute or two. You'll see progress in each window. Every run
after that is fast, since it skips setup that's already done.

## If PowerShell blocks the script from running

You'll see something like *"running scripts is disabled on this system"*.
That's execution policy, not a bug in the script. Fix for your current
terminal session only (doesn't change anything system-wide):

```powershell
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
```

Run that once per new terminal window before calling the scripts, or set it
permanently for your user account with `-Scope CurrentUser` instead of
`-Scope Process`.

## If backend setup fails on Python version

`start-backend.ps1` tries Python 3.13, then 3.12, then 3.11, in that order,
skipping 3.14+ on purpose — `pydantic-core` doesn't have a prebuilt wheel for
3.14 yet, so installing it tries to compile from Rust source and fails. If
none of 3.11–3.13 are found, the script tells you to run `py -0p` to see
what's actually installed and adjust.

## Stopping everything

Ctrl+C in each window, or just close the windows.
