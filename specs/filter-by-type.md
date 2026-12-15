# Filter by type

Spec for the "filter the list by type" task in `ROADMAP.md`. Product rules are in `PRD.md`.

## Goal

A user can narrow their media list to one type, for example only books.

## Done when

- `GET /media` accepts the optional query parameter `type` with one value: `book`, `movie`, `series` or `game`.
- With `type`, the list contains only the user's own items of that type.
- Without `type`, the list works as before.
- `type`, `status`, `sort` and the page parameters work together in one request. For example, `type=book&status=completed&sort=rating_desc` returns only completed books, highest rating first.
- `totalItems` and `totalPages` count only the items that match all the given filters.

## Edge cases

- **No matching items:** 200 with an empty list and `totalItems: 0`.
- **Unknown `type` value**, including different letter case such as `Book`: 400, and the error names the parameter.
- **Empty `type` value** (`type=`): 400, and the error names the parameter.
- **`type` given more than once**, even with the same value: 400, and the error names the parameter.
- **Misspelled parameter name**, such as `typ=book`: ignored like any unknown query parameter, so the list is not filtered by type. Whether this should change is open question 7 in `PRD.md`.

## Out of scope

- Several types in one request.
- Excluding a type, such as "everything except games".
- Sorting or grouping by type.
- The number of items of each type.
- New types, such as podcasts.
- Other filters and search by title.
- Saving the chosen filter for the user.
- Changes to the response format, the status filter, or the handling of unknown query parameters.

## Open questions

None.
