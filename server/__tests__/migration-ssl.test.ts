import { describe, expect, it } from "vitest";
import { migrationSslConfig } from "../migrate";

describe("migration database transport", () => {
  it.each(["localhost", "127.0.0.1", "[::1]"])("accepts a disposable loopback database at %s", (host) => {
    expect(migrationSslConfig(`postgresql://user:pass@${host}:5432/db`)).toBe(false);
  });
  it.each(["postgresql://localhost:pass@db.example.test/db", "postgresql://user:pass@db.example.test/db?name=localhost", "postgresql://user:pass@localhost.example.test/db"])("does not disable existing remote TLS based on incidental localhost text", (url) => {
    expect(migrationSslConfig(url)).toEqual({rejectUnauthorized:false});
  });
});
