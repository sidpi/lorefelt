import { describe, expect, it } from "vitest";
import {
  GAME_FIELDS,
  GENRE_FIELDS,
  buildGamesByIdsQuery,
  buildGamesQuery,
  buildGamesSearchQuery,
  buildGamesWhereQuery,
  buildGenresQuery,
  quoteApiCalypseString,
} from "../src/lib/igdb";

describe("igdb APICalypse builders", () => {
  it("builds a search query with the game field list", () => {
    const query = buildGamesSearchQuery("The Last of Us", 8);
    expect(query).toContain('search "The Last of Us";');
    expect(query).toContain(`fields ${GAME_FIELDS};`);
    expect(query).toContain("limit 8;");
    expect(GAME_FIELDS).toContain("cover.image_id");
    expect(GAME_FIELDS).toContain("rating");
    expect(GAME_FIELDS).toContain("first_release_date");
    expect(GAME_FIELDS).toContain("genres.id");
    expect(GAME_FIELDS).toContain("genres.name");
    expect(GAME_FIELDS).toContain("genres.slug");
    expect(query.split("\n").every((line) => line.endsWith(";"))).toBe(true);
  });

  it("escapes quotes in search terms and where values", () => {
    expect(quoteApiCalypseString('Say "hi"')).toBe('"Say \\"hi\\""');
    expect(buildGamesSearchQuery('Say "hi"')).toContain('search "Say \\"hi\\"";');
  });

  it("builds where, sort and limit clauses", () => {
    const query = buildGamesWhereQuery('slug = "celeste"', {
      sort: "rating desc",
      limit: 5,
    });
    expect(query).toContain('where slug = "celeste";');
    expect(query).toContain("sort rating desc;");
    expect(query).toContain(`fields ${GAME_FIELDS};`);
    expect(query).toContain("limit 5;");
  });

  it("strips trailing semicolons so clauses are not doubled", () => {
    const query = buildGamesWhereQuery('name = "Halo";', { sort: "name asc;" });
    expect(query).not.toContain(";;");
  });

  it("supports id lookups and a generic games query", () => {
    const byIds = buildGamesByIdsQuery([1020, 1234, -5], 2);
    expect(byIds).toContain("where id = (1020,1234);");
    expect(byIds).toContain("limit 2;");

    expect(buildGamesQuery({ where: "rating > 80", sort: "rating desc" })).toContain(
      "where rating > 80;",
    );
  });

  it("builds a genres query with the genre field list", () => {
    const query = buildGenresQuery();
    expect(query).toContain(`fields ${GENRE_FIELDS};`);
    expect(GENRE_FIELDS).toBe("id,name,slug");
    expect(query).toBe("fields id,name,slug;");
    expect(buildGenresQuery({ sort: "name asc", limit: 50 })).toContain("limit 50;");
  });
});
