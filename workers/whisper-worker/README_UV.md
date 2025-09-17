# Python Development with uv

This project uses `uv` for fast Python package management instead of traditional `pip` and `requirements.txt`.

## Installation

### Install uv
```bash
# macOS/Linux
curl -LsSf https://astral.sh/uv/install.sh | sh

# Or with Homebrew
brew install uv
```

## Usage

### Install dependencies
```bash
# Install all dependencies (creates .venv automatically)
uv sync

# Install with dev dependencies
uv sync --dev
```

### Add new dependencies
```bash
# Add a production dependency
uv add package-name

# Add a dev dependency
uv add --dev package-name
```

### Update dependencies
```bash
# Update all dependencies
uv sync --upgrade

# Update specific package
uv add package-name@latest
```

### Run commands in the virtual environment
```bash
# Run Python script
uv run python worker.py

# Run linting
uv run ruff check .
uv run mypy worker.py

# Format code
uv run ruff format
```

## Docker Integration

The Dockerfile has been updated to use `uv` for faster Docker builds:
- Installs uv in the container
- Uses `uv sync --frozen` to ensure reproducible builds
- Leverages uv.lock for exact dependency versions

## Benefits over pip

1. **Speed**: 10-100x faster than pip
2. **Lock file**: Automatic dependency locking with `uv.lock`
3. **Virtual environment**: Auto-creates and manages `.venv`
4. **Reproducibility**: Exact version pinning across environments
5. **Better resolution**: More reliable dependency resolver

## Migration from requirements.txt

The original `requirements.txt` has been replaced with:
- `pyproject.toml`: Project metadata and dependencies
- `uv.lock`: Locked dependency versions

To regenerate the lock file:
```bash
uv lock
```

## CI/CD Integration

```yaml
# GitHub Actions example
- name: Install uv
  run: curl -LsSf https://astral.sh/uv/install.sh | sh

- name: Install dependencies
  run: uv sync --frozen

- name: Run tests
  run: uv run pytest
```