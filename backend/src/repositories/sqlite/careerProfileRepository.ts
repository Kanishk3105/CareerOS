import Database from "better-sqlite3";
import { CareerProfile } from "../../domain/matching/types";
import { CareerProfileRepository } from "../types";

/**
 * Job Matching does not own profile data (SRS-010 §13: "The User
 * Profile SHALL remain authoritative for profile information"). This
 * adapter reads the real `user_profiles` table — owned and written
 * exclusively by the User Profile module — and projects it down to
 * the narrow shape the matching algorithm needs. There is no write
 * path here; profile writes only ever happen through
 * SqliteUserProfileRepository.
 */
interface Row {
  id: string;
  user_id: string;
  years_of_experience: number | null;
  skills: string;
  preferences: string;
  version: number;
  updated_at: string;
}

function toCareerProfile(row: Row): CareerProfile {
  const skills = (JSON.parse(row.skills) as Array<{ name: string }>).map((s) => s.name);
  const preferences = JSON.parse(row.preferences) as {
    preferredLocations: string[];
    workArrangement: string | null;
    targetRoles?: string[];
  };
  return {
    id: row.id,
    userId: row.user_id,
    skills,
    experienceYears: row.years_of_experience ?? 0,
    preferredLocations: preferences.preferredLocations,
    remoteOnly: preferences.workArrangement === "REMOTE",
    targetRoles: preferences.targetRoles ?? [],
    version: row.version,
    updatedAt: row.updated_at,
  };
}

export class SqliteCareerProfileRepository implements CareerProfileRepository {
  constructor(private readonly db: Database.Database) {}

  async findByUserId(userId: string): Promise<CareerProfile | null> {
    const row = this.db
      .prepare(
        "SELECT id, user_id, years_of_experience, skills, preferences, version, updated_at FROM user_profiles WHERE user_id = ?"
      )
      .get(userId) as Row | undefined;
    return row ? toCareerProfile(row) : null;
  }
}
