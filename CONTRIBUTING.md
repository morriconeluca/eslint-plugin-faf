# Contributing to eslint-plugin-faf

## Scope

- **Specification vs. plugin**: Propose changes to FAF architectural rules in the [FAF specification repository](https://github.com/morriconeluca/fractal-architecture-framework); open issues and pull requests here only for plugin implementation, types, performance, or documentation.
- **Language**: Write all issues, pull requests, commit messages, and changesets in English.

## Ways to Contribute

- **Editorial fixes**: Submit typos, broken links, and documentation clarifications directly as pull requests.
- **Bug reports**: Search existing issues first, then open an issue with:
  1. Node.js, ESLint, and `@morriconeluca/eslint-plugin-faf` versions.
  2. Minimal `faf.config.ts`, directory tree, and code snippet reproducing the issue.
  3. Observed vs. expected diagnostic, citing the relevant `FAF.md` section when applicable.
- **Enhancements**: Open an issue to align on the approach before submitting a pull request (e.g., performance, resolution or loader edge cases, diagnostics, or exported types).

## Submitting a Pull Request

1. **Set up**: Fork and clone the repository, branch from `main`, and run `npm ci`.
2. **Implement and verify**: Follow `AGENTS.md`, `faf.config.ts`, and `PROJECT.md` for architecture, coding conventions, testing, and quality gates.
3. **Add a changeset**: When changing published runtime behavior, exported types, or internal plugin architecture, commit a `.changeset/*.md` entry (e.g., via `npx changeset`).
4. **Commit and open the PR**: Address one concern per pull request, format commits per [Conventional Commits](https://www.conventionalcommits.org/) (`<type>(<scope>): <description>`, enforced by Husky + Commitlint), and reference any related issue in the pull request description.

## Conduct

Discuss ideas, not people. Support arguments with minimal reproductions, concrete directory trees, or specification references.

## License

Contributions are licensed under the [MIT License](./LICENSE).
