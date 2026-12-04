# Security policy

## Supported versions

Security fixes go into the latest release on npm. Please upgrade before reporting.

## Reporting a vulnerability

Please do not open a public issue. Report it privately through GitHub instead: on the [Security tab](https://github.com/MurilloY/Neuroplex/security), choose **Report a vulnerability**.

Include what you found, how to reproduce it and which version you used. You should get a first answer within a week.

## Scope

The areas that matter most:

- **`neuroplex serve --http`:** token checks, read-only mode and anything that could let a client reach files outside the brain.
- **Scanning:** a repository being scanned should never be able to run code or write outside the brain folder.
- **`neuroplex sync`:** git operations on the brain repository.

Everything runs locally and Neuroplex sends no data anywhere by itself, so there is no hosted service in scope.
