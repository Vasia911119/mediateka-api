# Sort by rating

Spec for the "sort the list by rating" task in `ROADMAP.md`. Product rules are in `PRD.md`.

## Goal

A user can order their media list by rating to find the items they rated highest or lowest.

## Done when

- `GET /media` accepts the query parameter `sort` with two values: `rating_desc` (highest rating first) and `rating_asc` (lowest rating first).
- Without `sort`, the list keeps its current order: newest items first.
- Items without a rating come after all rated items in both directions.
- Items with the same rating are ordered newest first, by when they were added, in both directions. The same rule orders the items without a rating.
- The order applies to the whole list, which is then split into pages: items without a rating are at the end of the list, not at the end of each page.
- Sorting changes only the order: the same items are returned, and the total count still includes items without a rating.
- Sorting and the status filter work together in one request.

## Edge cases

- **No rated items in the result**, for example only `planned` items: the request succeeds, and the items are ordered newest first.
- **Invalid or empty `sort` value**, including `rating` without a direction: 400, and the error names the parameter.
- **`sort` given more than once**, even with the same value: 400, and the error names the parameter.
- **Misspelled parameter name:** ignored like any unknown query parameter, so the list keeps its default order. Whether this should change is open question 7 in `PRD.md`.

## Out of scope

- Sorting by any other field, such as title, completion date or type.
- Sorting by several fields chosen by the user.
- A filter by rating, such as "only 4 and 5" or "only rated".
- The filter by type, which is a separate task in `ROADMAP.md`.
- Saving the chosen sort for the user.
- Changes to the response format, the rating rules, or the handling of unknown query parameters.

## Open questions

None.
