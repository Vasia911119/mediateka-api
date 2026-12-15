# mediateka-api

REST API for a personal media list. Request flow: router → `authenticate` / `validate` → controller → service → Prisma.

## Docs

- `PRD.md`: product scope, business rules, planned changes and open questions. Read it before you add or change an endpoint, a field, a status, or any rule about ratings, completion or ownership. If the task depends on an open question there, ask the user.
- `docs/openapi.yaml`: OpenAPI description of every endpoint, shown at `/docs`. When an endpoint changes, update the description in the same change. `npm test` compares only endpoints and request input: check responses and error codes yourself.
- `ROADMAP.md`: tasks in priority order. Read it when you choose, start or finish a task.
- `specs/`: one spec per feature: expected behavior, edge cases, scope and open questions. Read the spec of a feature before you plan, build, test or change that feature.

## Checks

Run all four before you report a code change as done:

```sh
npm run typecheck
npm run lint
npm run format:check
npm test
```

`npm test` deletes `test.db` and creates it again from the migrations. `dev.db` is not touched.

## Reuse these

| Need                                  | Use                                                                           | Where                             |
| ------------------------------------- | ----------------------------------------------------------------------------- | --------------------------------- |
| Validate body, query or params        | `validate({ body, query, params })`                                           | `src/middleware/validate.ts`      |
| Require a session                     | `authenticate`                                                                | `src/middleware/authenticate.ts`  |
| Get the current user in a controller  | `getAuthUser(res)`                                                            | `src/middleware/authenticate.ts`  |
| Read, set or clear the session cookie | `readSessionToken`, `setSessionCookie`, `clearSessionCookie`                  | `src/middleware/authenticate.ts`  |
| Hash a session token                  | `hashToken`                                                                   | `src/helpers/hash-token.ts`       |
| Compute status, rating, `completedAt` | `applyCompletionRule(current, changes, now)`                                  | `src/media/completion-rule.ts`    |
| Select the public fields of an item   | `mediaSelect`                                                                 | `src/media/media.service.ts`      |
| Validate a media field                | `mediaTypeSchema`, `mediaStatusSchema`, `ratingSchema`, `titleSchema`         | `src/media/media.schema.ts`       |
| Validate a media request              | `createMediaSchema`, `updateMediaSchema`, `listMediaQuerySchema`              | `src/media/media.schema.ts`       |
| Validate an `:id` param               | `mediaIdParamsSchema`                                                         | `src/media/media.schema.ts`       |
| Validate credentials                  | `registerSchema`, `loginSchema`, `emailSchema`                                | `src/auth/auth.schema.ts`         |
| Return an error                       | throw `createError(status, message)`; for a bad input field, throw `ZodError` | `src/middleware/error-handler.ts` |
| Read config, query the DB, log        | `env`, `prisma`, `logger`                                                     | `src/config`, `src/db`, `src`     |

`mediaSelect`, `titleSchema` and `emailSchema` are private to their files. Export them when another file needs them.

## Pitfalls

- **Parsed input:** `validate` puts the parsed body in `req.body`, but parsed query and params in `res.locals.query` and `res.locals.params`. `req.query` and `req.params` still hold raw strings.
- **Unknown keys:** body schemas are `z.strictObject` and return 400. `listMediaQuerySchema` is `z.object` and drops unknown params silently, so a filter missing from the schema returns the unfiltered list.
- **Ownership:** put `userId` in the `where` of every media query. Another user's item gives 404, the same as a missing one.
- **Completion rule:** `update` writes `status`, `rating` and `completedAt` on every PATCH, also when only the title changes. `applyCompletionRule` returns `null` for rating and date for every status except `completed`.
- **No DB safety net:** SQLite stores enums as `TEXT` without `CHECK`, and `rating` has no range. Only the app enforces these rules, so writes that bypass the schemas can store invalid data.
- **Generated client:** `generated/` is git-ignored. `mediaTypeSchema` and `mediaStatusSchema` are built from its enums, so they stay stale after a change in `prisma/schema.prisma` until the client is generated again.
- **Default status:** `"planned"` is set in `prisma/schema.prisma`, `src/media/media.schema.ts` and `src/media/completion-rule.ts`. Change all three together.
- **`npm run db:reset` erases `dev.db`:** Prisma blocks it for AI agents. Ask the user for explicit consent each time.
- **Router tests delete all users** in `beforeEach`. Run them only through `npm test`, which selects `test.db`.
