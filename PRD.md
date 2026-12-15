# Mediateka API: product requirements

## Product

A REST API for one person to keep a personal list of books, movies, series and games: what they plan, what they are on now, what they finished and how they rated it. Each user has a separate list, and users never see each other's items. There is no frontend in this repository.

## Main features

- **Account:** register, log in, log out, see the current user.
- **Media items:** create, view, update and delete an item. An item has a title, type, status, rating and completion date.
- **List:** newest items first or sorted by rating, in pages, with optional type and status filters.

## Business rules

### Confirmed by the product owner

Already in the code:

- A user sees and changes only their own items.
- The rating scale is 1 to 5. It is final.
- A rating cannot be removed while the item stays completed.
- Duplicates are allowed: the same title and type can be added more than once.
- The list can be sorted by rating, highest or lowest first. Items without a rating come last in both directions, and items with the same rating are ordered newest first.
- The list can be filtered by one type. The type filter, the status filter and the sort work together.

Not in the code yet:

- The user can set and correct the completion date, for example for a book finished last year. Today only the server sets it, and a request with `completedAt` gets 400.
- Two more statuses are needed: "dropped" and "on hold". Today there are three: `planned`, `in_progress`, `completed`.

### Current behavior, taken from the code

The product owner has not confirmed these rules.

Items:

- The type is `book`, `movie`, `series` or `game`.
- The title has 1 to 100 characters after trimming.
- A new item is `planned` unless the request gives another status.
- An item can move from any status to any other.
- Only a completed item can have a rating. The rating is a whole number and is optional.
- The completion date is set when the item becomes completed. It does not change while the item stays completed.
- When an item leaves `completed`, its rating and completion date are erased.
- Another user's item gives the same 404 as an item that does not exist.

List:

- A page has 20 items by default and 100 at most.
- Unknown query parameters are ignored.

Account:

- An email belongs to one account. Letter case does not matter.
- A password has at least 8 characters.
- Registration also logs the user in.
- A session lasts 7 days from login and is not extended by use.
- A user can have several sessions. Logout ends only the current one.

## Open questions

1. What should be added next?
2. Are there existing clients that depend on the current response format? Will a frontend on another domain use the API?
3. Should the rating and completion date be erased when an item leaves `completed`? What should happen when the user watches, reads or plays something again?
4. What are the API names of the two new statuses? `dropped` and `on_hold` are proposed.
5. Can a dropped item have a rating? The proposal is no, as for every status except `completed`.
6. Which other filters and sort orders does the list need, besides the type and status filters and the sort by rating? Does it need search?
7. Should an unknown query parameter give 400 or be ignored?
8. Are password change, account deletion and logout from all devices needed?
9. Are there other product rules that are not listed here?
