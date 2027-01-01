# 2027-01-01 self-hosted pass

## Scope

The stack from `docker-compose.yml` and `docker-compose.prod.yml` with a new Postgres, started
with the README's self-host steps. The same check ran on `main` at `5ae2d9b` and on this change,
and the two were compared.

## What ran

- Every `/api` route of the gateway, called through the web app and directly on the gateway:
  signed out, and as viewer, operator and admin. The answers are the same both ways.
- Every page, opened in a browser signed out and as each role. Every button and link was pressed as
  admin, except delete buttons, sign out and links to other sites. The delete routes were called directly.
- The repaired paths twice each: Ingest + Evaluate, the four ticket buttons, tickets and scenario
  runs signed out and signed in, an idle Admin page, files on tickets and comments, the save
  buttons, and the Platform page.
- A restart and a recreation of the stack, after which tickets, comments, files, events and decisions were still there.
- The public demo build (`NEXT_PUBLIC_DEMO_MODE=1`), page by page against `main`.
- The steps of CI's Compose job, with the images already built.
- `make lint`, `make test`, `make praxis-test`, `pnpm test:unit`, `pnpm typecheck`,
  `pnpm lint:gpt-taste:ci`, and `make demo` with `make demo-seed` and `make demo-validate`.

## Known gaps

The README lists them under "Known gaps when self-hosted".

## Not tested

- The browser was WebKit on Linux. No Chrome, Firefox or Safari, and no real phone.
- The Playwright suites, because their browser download was blocked where this ran.
- The images were built on local copies of the pinned base images, because the Alpine and Debian
  mirrors were blocked. CI builds the unmodified ones.
- Fly.io, Railway, several gateways at once, and a real AWS account.
