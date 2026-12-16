# Mediateka API: product requirements

## Product

A REST API for one person to keep a personal list of books, movies, series and games: what they plan, what they are on now, what they finished and how they rated it. Each user has a separate list, and users never see each other's items. There is no frontend in this repository.

## Main features

- **Account:** register, log in, log out, see the current user.
- **Media items:** create, view, update and delete an item. An item has a title, type, status, rating and completion date.
- **List:** newest items first or sorted by rating, in pages, with optional type and status filters.

## Business rules

Sources are `file:line` as of commit `d2cf729`.

### Confirmed by the product owner

Already in the code:

- A user sees and changes only their own items. Source: `src/media/media.service.ts:50`, `:72`, `:92`, `:108`, `:125`.
- Only a completed item can have a rating. The rating is a whole number from 1 to 5 and is optional. The scale is final. Source: `src/media/media.schema.ts:9`, `:15`, `:23`, `src/media/completion-rule.ts:22-31`.
- A rating cannot be removed while the item stays completed. Source: `src/media/media.schema.ts:23`, `src/media/completion-rule.ts:38`.
- Duplicates are allowed: the same title and type can be added more than once. Source: `prisma/schema.prisma:42-55` (no `@@unique`).
- The list can be sorted by rating, highest or lowest first. Items without a rating come last in both directions, and items with the same rating are ordered newest first. Source: `src/media/media.schema.ts:34`, `src/media/media.service.ts:28-36`, `:55`.
- The list can be filtered by one type. The type filter, the status filter and the sort work together. Source: `src/media/media.schema.ts:32-34`, `src/media/media.service.ts:50-55`.

Not in the code yet:

- The user can set and correct the completion date, for example for a book finished last year. Today only the server sets it, and a request with `completedAt` gets 400.
- Two more statuses are needed: "dropped" and "on hold". Today there are three: `planned`, `in_progress`, `completed`.

### Current behavior, taken from the code

The product owner has not confirmed these rules.

Items:

- The type is `book`, `movie`, `series` or `game`. Source: `prisma/schema.prisma:11-16`, `src/media/media.schema.ts:4`.
- The title has 1 to 100 characters after trimming. Source: `src/media/media.schema.ts:7`.
- A new item is `planned` unless the request gives another status. Source: `src/media/media.schema.ts:14`, `src/media/completion-rule.ts:20`, `prisma/schema.prisma:46`.
- An item can move from any status to any other. Source: `src/media/media.schema.ts:22`, `src/media/completion-rule.ts:20-43` (no transition check).
- The completion date is set when the item becomes completed. It does not change while the item stays completed. Source: `src/media/completion-rule.ts:35-43`.
- When an item leaves `completed`, its rating and completion date are erased. Source: `src/media/completion-rule.ts:32`.
- Another user's item gives the same 404 as an item that does not exist. Source: `src/media/media.service.ts:70-79`, `:104-117`, `:123-129`.

List:

- A page has 20 items by default and 100 at most. Source: `src/media/media.schema.ts:36`.
- Unknown query parameters are ignored. Source: `src/media/media.schema.ts:31` (`z.object`, not `z.strictObject`).

Account:

- An email belongs to one account. Letter case does not matter. Source: `prisma/schema.prisma:26`, `src/auth/auth.schema.ts:3`, `src/auth/auth.service.ts:48-53`.
- A password has at least 8 characters. Source: `src/auth/auth.schema.ts:7`.
- Registration also logs the user in. Source: `src/auth/auth.service.ts:45`, `src/auth/auth.controller.ts:15-16`.
- A session lasts 7 days from login and is not extended by use. Source: `src/auth/auth.service.ts:9`, `:32`, `:77-96`.
- A user can have several sessions. Logout ends only the current one. Source: `src/auth/auth.service.ts:26-36`, `:73-75`.

## Open questions

1. What should be added next?
2. Are there existing clients that depend on the current response format? Will a frontend on another domain use the API?
3. Should the rating and completion date be erased when an item leaves `completed`? What should happen when the user watches, reads or plays something again?
4. What are the API names of the two new statuses? `dropped` and `on_hold` are proposed.
5. Which other filters and sort orders does the list need, besides the type and status filters and the sort by rating? Does it need search?
6. Are password change, account deletion and logout from all devices needed?
7. Should an unknown query parameter give 400 or be ignored?
8. Are there other product rules that are not listed here?
