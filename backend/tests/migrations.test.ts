import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { Miniflare } from "miniflare";
import { readFile } from "node:fs/promises";

let miniflare: Miniflare;
let DB: D1Database;

async function applyMigration(name: string): Promise<void> {
  const migration = await readFile(
    new URL(`../migrations/${name}`, import.meta.url),
    "utf8"
  );
  for (const statement of migration.split(";").map((part) => part.trim()).filter(Boolean)) {
    await DB.exec(`${statement};`);
  }
}

beforeAll(async () => {
  miniflare = new Miniflare({
    modules: true,
    script: "export default { fetch(){ return new Response('ok') } }",
    d1Databases: ["DB"]
  });
  DB = await miniflare.getD1Database("DB");
});

afterAll(async () => {
  await miniflare?.dispose();
});

describe("Supabase Auth schema migration", () => {
  it("removes only password hashes and preserves user-owned records and foreign keys", async () => {
    await applyMigration("0001_initial.sql");
    await DB.prepare(
      "INSERT INTO users(id,email,password_hash,display_name) VALUES(?,?,?,?)"
    ).bind(
      "legacy-user",
      "legacy@example.test",
      "pbkdf2$legacy-local-only",
      "Legacy User"
    ).run();
    await DB.prepare(
      "INSERT INTO reports(id,user_id,title) VALUES(?,?,?)"
    ).bind("legacy-report", "legacy-user", "Preserved report").run();
    await DB.prepare(
      "INSERT INTO sessions(id,user_id,token_hash,expires_at) VALUES(?,?,?,datetime('now','+1 day'))"
    ).bind("legacy-session", "legacy-user", "legacy-token-hash").run();

    await applyMigration("0002_communication.sql");
    await applyMigration("0003_study_and_chat.sql");
    await applyMigration("0004_supabase_auth.sql");
    await applyMigration("0005_community_role_change.sql");
    await applyMigration("0006_community_codes.sql");
    await applyMigration("0007_study_plan_structure.sql");
    await applyMigration("0008_club_rooms.sql");
    await applyMigration("0009_club_experience.sql");
    await applyMigration("0010_study_sessions.sql");

    const user = await DB.prepare(
      "SELECT id,email,display_name,role,community_role,community_role_change_used,community_code FROM users WHERE id=?"
    ).bind("legacy-user").first<{
      id: string;
      email: string;
      display_name: string;
      role: string;
      community_role: string;
      community_role_change_used: number;
      community_code: string | null;
    }>();
    expect(user).toMatchObject({
      id: "legacy-user",
      email: "legacy@example.test",
      display_name: "Legacy User",
      role: "user",
      community_role: "student",
      community_role_change_used: 0,
      community_code: null
    });
    expect(await DB.prepare("SELECT id FROM reports WHERE id=?")
      .bind("legacy-report").first()).toBeTruthy();
    expect(await DB.prepare("SELECT id FROM sessions WHERE id=?")
      .bind("legacy-session").first()).toBeTruthy();

    const columns = await DB.prepare("PRAGMA table_info(users)").all<{ name: string }>();
    expect(columns.results.map((column) => column.name)).not.toContain("password_hash");
    expect((await DB.prepare("PRAGMA foreign_key_check").all()).results).toEqual([]);
    const linkColumns = await DB.prepare("PRAGMA table_info(counselor_links)").all<{ name: string }>();
    expect(linkColumns.results.map((column) => column.name)).toContain("requested_by_user_id");
    const planCellColumns = await DB.prepare("PRAGMA table_info(counselor_plan_cells)").all<{ name: string }>();
    expect(planCellColumns.results.map((column) => column.name)).toContain("actual_study_seconds");
    expect((await DB.prepare("PRAGMA foreign_key_check").all()).results).toEqual([]);
  });
});
