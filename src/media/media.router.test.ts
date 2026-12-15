import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { app } from "../app.ts";
import { prisma } from "../db/prisma.ts";

// An agent keeps the session cookie between requests, like a browser.
let agent = request.agent(app);

beforeEach(async () => {
  // Sessions and media items are deleted together with their user.
  await prisma.user.deleteMany();

  agent = request.agent(app);
  await agent
    .post("/auth/register")
    .send({ email: "user@example.com", password: "password123" });
});

describe("POST /media", () => {
  it("creates an item with the planned status by default", async () => {
    const res = await agent
      .post("/media")
      .send({ title: "Dune", type: "book" });

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      title: "Dune",
      type: "book",
      status: "planned",
      rating: null,
      completedAt: null,
    });
  });

  it("sets the completion date when creating a completed item", async () => {
    await agent
      .post("/media")
      .send({ title: "Dune", type: "book", status: "completed", rating: 5 });

    const item = await prisma.mediaItem.findFirstOrThrow();
    expect(item.completedAt).toBeInstanceOf(Date);
  });

  it("rejects an item without a title", async () => {
    const res = await agent.post("/media").send({ type: "book" });

    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty("errors.title");
  });
});

describe("GET /media/:id", () => {
  it("returns an item by id", async () => {
    await agent.post("/media").send({ title: "Dune", type: "book" });
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.get(`/media/${item.id}`);

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ id: item.id, title: "Dune" });
  });

  it("returns 404 for an item that does not exist", async () => {
    const res = await agent.get("/media/999999");

    expect(res.status).toBe(404);
  });
});

describe("PATCH /media/:id", () => {
  it("updates the title of an item", async () => {
    await agent.post("/media").send({ title: "Dune", type: "book" });
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent
      .patch(`/media/${item.id}`)
      .send({ title: "Dune Messiah" });

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ title: "Dune Messiah", type: "book" });
  });

  it("rejects an empty update", async () => {
    await agent.post("/media").send({ title: "Dune", type: "book" });
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.patch(`/media/${item.id}`).send({});

    expect(res.status).toBe(400);
  });
});

describe("DELETE /media/:id", () => {
  it("deletes an item", async () => {
    await agent.post("/media").send({ title: "Dune", type: "book" });
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.delete(`/media/${item.id}`);

    expect(res.status).toBe(204);
    expect(await prisma.mediaItem.count()).toBe(0);
  });
});

describe("GET /media", () => {
  async function listTitles(query: string): Promise<string[]> {
    const res = await agent.get(`/media?${query}`);
    expect(res.status).toBe(200);
    const body = res.body as { items: { title: string }[] };
    return body.items.map(({ title }) => title);
  }

  it("returns 401 without a session", async () => {
    const res = await request(app).get("/media");

    expect(res.status).toBe(401);
  });

  it("lists the newest items first by default", async () => {
    await agent.post("/media").send({ title: "First", type: "book" });
    await agent.post("/media").send({ title: "Second", type: "book" });
    await agent.post("/media").send({ title: "Third", type: "book" });

    const res = await agent.get("/media");

    expect(res.body).toMatchObject({
      items: [{ title: "Third" }, { title: "Second" }, { title: "First" }],
    });
  });

  it("filters items by status", async () => {
    await agent
      .post("/media")
      .send({ title: "Dune", type: "book", status: "completed" });
    await agent
      .post("/media")
      .send({ title: "Hades", type: "game", status: "planned" });

    const res = await agent.get("/media?status=completed");

    expect(res.body).toMatchObject({
      items: [{ title: "Dune" }],
      totalItems: 1,
    });
  });

  it("returns the requested page with the totals", async () => {
    await agent.post("/media").send({ title: "First", type: "book" });
    await agent.post("/media").send({ title: "Second", type: "book" });
    await agent.post("/media").send({ title: "Third", type: "book" });

    const res = await agent.get("/media?page=2&perPage=2");

    expect(res.body).toMatchObject({
      items: [{ title: "First" }],
      page: 2,
      perPage: 2,
      totalItems: 3,
      totalPages: 2,
    });
  });

  it("rejects an invalid page number", async () => {
    const res = await agent.get("/media?page=0");

    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty("errors.page");
  });

  describe("sorted by rating", () => {
    // Oldest first. "new" items are added after "old" ones.
    const items = [
      { title: "Unrated old", type: "book", status: "completed" },
      { title: "Three old", type: "book", status: "completed", rating: 3 },
      { title: "Five", type: "book", status: "completed", rating: 5 },
      { title: "Planned", type: "book", status: "planned" },
      { title: "One", type: "book", status: "completed", rating: 1 },
      { title: "Three new", type: "book", status: "completed", rating: 3 },
      { title: "Unrated new", type: "book", status: "completed" },
    ];

    beforeEach(async () => {
      for (const item of items) {
        await agent.post("/media").send(item);
      }
    });

    it.each([
      ["rating_desc", ["Five", "Three new", "Three old", "One"]],
      ["rating_asc", ["One", "Three new", "Three old", "Five"]],
    ])(
      "orders by %s, then newest first, with unrated items last",
      async (sort, rated) => {
        expect(await listTitles(`sort=${sort}`)).toEqual([
          ...rated,
          "Unrated new",
          "Planned",
          "Unrated old",
        ]);
      },
    );

    it("orders the whole list before splitting it into pages", async () => {
      const res = await agent.get("/media?sort=rating_asc&page=2&perPage=3");

      expect(res.body).toMatchObject({
        items: [
          { title: "Five" },
          { title: "Unrated new" },
          { title: "Planned" },
        ],
        totalItems: items.length,
        totalPages: 3,
      });
    });

    it("works together with the status filter", async () => {
      expect(await listTitles("sort=rating_desc&status=completed")).toEqual([
        "Five",
        "Three new",
        "Three old",
        "One",
        "Unrated new",
        "Unrated old",
      ]);
    });

    it("lists the newest first when no item has a rating", async () => {
      await agent
        .post("/media")
        .send({ title: "Planned new", type: "book", status: "planned" });

      expect(await listTitles("sort=rating_asc&status=planned")).toEqual([
        "Planned new",
        "Planned",
      ]);
    });

    it.each([
      "sort=title_asc",
      "sort=rating",
      "sort=",
      "sort=rating_desc&sort=rating_asc",
      "sort=rating_desc&sort=rating_desc",
    ])("rejects %s", async (query) => {
      const res = await agent.get(`/media?${query}`);

      expect(res.status).toBe(400);
      expect(res.body).toHaveProperty("errors.sort");
    });

    it("ignores a misspelled parameter name", async () => {
      expect(await listTitles("srot=rating_desc")).toEqual(
        items.map(({ title }) => title).reverse(),
      );
    });
  });

  describe("filtered by type", () => {
    // Oldest first.
    const items = [
      { title: "Book three", type: "book", status: "completed", rating: 3 },
      { title: "Movie five", type: "movie", status: "completed", rating: 5 },
      { title: "Book five", type: "book", status: "completed", rating: 5 },
      { title: "Book planned", type: "book", status: "planned" },
      { title: "Series", type: "series", status: "in_progress" },
      { title: "Game", type: "game", status: "planned" },
      { title: "Book one", type: "book", status: "completed", rating: 1 },
    ];

    beforeEach(async () => {
      for (const item of items) {
        await agent.post("/media").send(item);
      }
    });

    it.each([
      ["book", ["Book one", "Book planned", "Book five", "Book three"]],
      ["movie", ["Movie five"]],
      ["series", ["Series"]],
      ["game", ["Game"]],
    ])("returns only items of type %s", async (type, titles) => {
      expect(await listTitles(`type=${type}`)).toEqual(titles);
    });

    it("works together with the status filter, the sort and the pages", async () => {
      const res = await agent.get(
        "/media?type=book&status=completed&sort=rating_desc&page=2&perPage=2",
      );

      expect(res.body).toMatchObject({
        items: [{ title: "Book one" }],
        totalItems: 3,
        totalPages: 2,
      });
    });

    it("returns an empty list when no item matches", async () => {
      const res = await agent.get("/media?type=movie&status=planned");

      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({ items: [], totalItems: 0 });
    });

    it.each([
      "type=podcast",
      "type=Book",
      "type=",
      "type=book&type=movie",
      "type=book&type=book",
    ])("rejects %s", async (query) => {
      const res = await agent.get(`/media?${query}`);

      expect(res.status).toBe(400);
      expect(res.body).toHaveProperty("errors.type");
    });

    it("ignores a misspelled parameter name", async () => {
      expect(await listTitles("typ=book")).toEqual(
        items.map(({ title }) => title).reverse(),
      );
    });
  });
});

describe("another user's items", () => {
  beforeEach(async () => {
    const otherAgent = request.agent(app);
    await otherAgent
      .post("/auth/register")
      .send({ email: "other@example.com", password: "password123" });
    await otherAgent.post("/media").send({ title: "Hades", type: "game" });
  });

  it("returns 404 when reading another user's item", async () => {
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.get(`/media/${item.id}`);

    expect(res.status).toBe(404);
  });

  it("returns 404 and changes nothing when updating another user's item", async () => {
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.patch(`/media/${item.id}`).send({ title: "Mine" });

    expect(res.status).toBe(404);
    expect(await prisma.mediaItem.findFirstOrThrow()).toEqual(item);
  });

  it("returns 404 and keeps the item when deleting another user's item", async () => {
    const item = await prisma.mediaItem.findFirstOrThrow();

    const res = await agent.delete(`/media/${item.id}`);

    expect(res.status).toBe(404);
    expect(await prisma.mediaItem.count()).toBe(1);
  });

  it("lists only the user's own items", async () => {
    await agent.post("/media").send({ title: "Dune", type: "book" });

    const res = await agent.get("/media");

    expect(res.body).toMatchObject({
      items: [{ title: "Dune" }],
      totalItems: 1,
    });
  });

  it("does not list another user's items of the requested type", async () => {
    await agent.post("/media").send({ title: "Celeste", type: "game" });

    const res = await agent.get("/media?type=game");

    expect(res.body).toMatchObject({
      items: [{ title: "Celeste" }],
      totalItems: 1,
    });
  });
});
