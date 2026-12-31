# Contributing to Syrx SDK

Thank you for contributing to **Syrx** (`syrx-security-sdk`)! We welcome bug reports, documentation improvements, test additions, and pull requests.

## Ways to Contribute

- **Report a bug** using the [Bug Report](.github/ISSUE_TEMPLATE/bug_report.yml) template.
- **Request a feature** using the [Feature Request](.github/ISSUE_TEMPLATE/feature_request.yml) template.
- **Report a security vulnerability** privately — see [SECURITY.md](SECURITY.md).
- **Submit a pull request** for fixes, docs, tests, or enhancements.

## Local Development Setup

Requires Python **3.10–3.14**.

```bash
git clone https://github.com/syrx24/SYRX.git
cd SYRX

python -m venv .venv
# Windows (PowerShell)
.\.venv\Scripts\Activate.ps1
# macOS / Linux
source .venv/bin/activate

pip install --upgrade pip
pip install -e ".[dev]"
```

## Running Checks Before Opening a PR

Run these checks locally so CI passes cleanly:

```bash
# Lint
ruff check packages tests scripts

# Syntax check
python -m compileall -q packages scripts

# Unit & integration tests (excluding slow / real GGUF model tests)
AEGIS_TELEMETRY_ENABLED=false pytest -c pyproject.toml tests/unit tests/integration -m "not real_model and not slow" -v

# Build sdist and wheel
python -m build
```

On Windows PowerShell, set the env var before pytest:

```powershell
$env:AEGIS_TELEMETRY_ENABLED = "false"
pytest -c pyproject.toml tests/unit tests/integration -m "not real_model and not slow" -v
```

## Pull Request Guidelines

1. Fork the repo and create a focused branch from `main` (e.g. `fix/policy-cache-key` or `feat/ollama-timeout`).
2. Keep changes small and focused; avoid unrelated formatting diffs.
3. Add or update unit tests for any behavior change.
4. Make sure you do **not** commit `.env` files, API keys, model weights (`*.gguf`, `*.onnx`), or build artifacts (`dist/`).
5. Open a PR describing **what** changed, **why**, and **how you tested it**.

## Code Style

- Follow the Ruff configuration in `pyproject.toml` (`line-length = 100`, `target-version = "py310"`).
- Prefer type annotations on public functions and classes.
- Keep `import syrx` free of global side effects (no `.env` auto-loading, no root logger overrides).

## License

By contributing to this repository, you agree that your contributions will be licensed under the [MIT License](LICENSE).
