# API documentation

Spec for the "API documentation" task in `ROADMAP.md`. Product rules are in `PRD.md`.

## Goal

A person can read how the API works today and try it from a browser page. The description stays true: when the code and the description differ in endpoints or request input, the tests fail.

## Done when

### Access

- `/docs` shows a Swagger UI page with the API description.
- `/docs/openapi.yaml` returns the same description as a file, for example to import into Postman.
- Both addresses open without a session in every environment, including production.
- The page works without internet access: everything it loads comes from the API server.

### Trying requests

- Every described endpoint can be called from the page, including those that create, change or delete data.
- The requests go to the server that served the page and act on real data.
- After a successful `POST /auth/login` from the page, requests to `/media` from the page work as that user, with no other setup.
- The login example contains the demo user's email and password from `README.md`.
- The page warns that its requests change real data and that a deletion is permanent.

### Content

- Every account and media endpoint is described, in English.
- The description states what the API does today, including rules that `PRD.md` lists as not confirmed, and presents them all the same way. Planned changes stay in `PRD.md`.
- Each endpoint lists the errors that its own rules produce (400, 401, 404 for an item, 409 for a taken email), each with its format and an example.
- Both error formats are described: 400 has `message` and `errors` by field; every other error has only `message`.
- The introduction describes, once for all endpoints: 413 (request body too large), 500, and the 404 for an address that does not exist (`Route not found`).

### Staying in sync

- `npm test` fails when an endpoint is in the code but not in the description, or in the description but not in the code.
- `npm test` fails when the request input of an endpoint differs between the code and the description: fields and parameters, which are required, allowed values, limits (for example, rating 1 to 5).
- `CLAUDE.md` has a rule: when an endpoint changes, update the description in the same change.
- `README.md` has a short section that gives the `/docs` address.

## Edge cases

- **No session:** the page still opens. A request from it to an endpoint that needs a session gets the API's normal 401.
- **Production over plain HTTP:** not supported. Login from the page in production requires HTTPS.
- **Missing or broken description file:** the server does not start and reports the reason. Broken means that the file is not valid YAML or has no OpenAPI version, `info` or `paths`. Smaller mistakes, such as a broken reference, do not stop the server.
- **Less obvious 400 errors:** the description explains an unknown body field, a `PATCH` with no fields, and a rating for an item that is not completed.
- **Unknown query parameters in the list:** described as ignored, which is the current behavior.
- **Another user's item:** described as the same 404 as a missing item.
- **Documentation addresses:** `/docs` and `/docs/openapi.yaml` are not part of the description, and the sync tests do not require them there.
- **Responses that differ from the description:** the tests do not detect a difference in response format or error codes. The author of the change checks these.
- **Input rules that the tests do not compare:** at least one field in a `PATCH`, spaces removed around a title, the exact email pattern, the technical upper limit of `page`, and input that is checked outside the route's own validation. The author of the change checks these.

## Out of scope

- Changes to the behavior of existing endpoints. Report an API bug found during this task to the user and leave it unfixed.
- New statuses, a completion date set by the user, sorting, and the filter by type.
- Access to the API from another domain (CORS).
- An API version in addresses, such as `/v1`.
- A generated client or a ready Postman collection.
- A custom page design or a Ukrainian translation.
- Automatic checks of the response format.

## Open questions

None.
