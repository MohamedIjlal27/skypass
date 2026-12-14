# 0004. CI/CD and DevSecOps pipeline

Status: accepted

## Decision

GitHub Actions, least-privilege (`contents: read` by default), actions pinned to major versions with Dependabot raising updates.

| Stage                          | Job                                                                      | Gate                                                                      |
| ------------------------------ | ------------------------------------------------------------------------ | ------------------------------------------------------------------------- |
| Format, lint, unit test, build | `verify` (`nx affected`, Nx cache)                                       | any failure; also fails if the generated API client differs from the spec |
| SAST                           | `codeql.yml` (security-extended) and `semgrep`                           | Semgrep fails on ERROR severity; CodeQL results appear in code scanning   |
| SCA                            | `sca`: `npm audit --omit=dev --audit-level=high`, OWASP Dependency-Check | high npm advisories; CVSS ≥ 7                                             |
| Secrets                        | `secrets`: gitleaks over full history                                    | any finding                                                               |
| DAST                           | `dast`: ZAP API scan from the OpenAPI spec against the built API         | alerts above the ZAP defaults                                             |

Stages that depend on code not yet written join the pipeline in the phase that adds that code: Playwright and Appium E2E (phases 3 and 6), Fastlane Android/iOS builds with signing (phase 2, when the native project exists), SonarCloud (phase 6).

## Consequences

- `npm audit` covers runtime dependencies only; dev-tool advisories are reported by Dependabot and Dependency-Check but do not block, since they do not ship.
- Dependency-Check needs a free NVD API key (`NVD_API_KEY`) to be usable at CI speed.
- CodeQL only blocks merges once it is made a required check in branch protection.
- Nothing here has run on GitHub yet; it was written against the actions' documented inputs and the same commands pass locally.
