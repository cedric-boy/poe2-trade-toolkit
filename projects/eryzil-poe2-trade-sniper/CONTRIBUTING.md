# Contributing to PoE2 Trade Sniper

Thanks for wanting to improve PoE2 Trade Sniper.

This project is meant to stay beginner-friendly, local, and read-only.

## Reporting bugs

Please use the bug report issue template and include:

- App version
- Operating system
- Python version
- Steps to reproduce
- Expected behavior
- Actual behavior
- Screenshots or logs if helpful
- Whether Demo Mode is enabled

## Suggesting features

Please use the feature request issue template and explain:

- What problem the feature solves
- How you imagine it working
- Any safety or rate-limit concerns

## Pull requests

Before opening a pull request:

1. Keep the code readable and beginner-friendly.
2. Run a basic syntax check:

   ```powershell
   python -m compileall .
   ```

3. Do not add unnecessary dependencies.
4. Update documentation if behavior changes.

## Safety boundaries

Contributions must preserve these boundaries:

- No auto-whispering.
- No auto-clicking.
- No auto-buying.
- No game-client interaction.
- No account login.
- No credential, cookie, password, or token storage.
- No bypassing trade-site rate limits.

If a feature crosses those lines, it does not belong in this project.

