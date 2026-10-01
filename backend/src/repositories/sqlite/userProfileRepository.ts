import Database from "better-sqlite3";
import {
  CareerPreferences,
  ProfileLocation,
  ProfileStatus,
  UserProfile,
  emptyContact,
  emptyLinks,
} from "../../domain/profile/types";
import { UserProfileRepository } from "../profile/types";

interface Row {
  id: string;
  user_id: string;
  display_name: string;
  professional_summary: string | null;
  current_role: string | null;
  employment_status: string | null;
  industry: string | null;
  seniority: string | null;
  years_of_experience: number | null;
  location: string;
  timezone: string | null;
  skills: string;
  education: string;
  experience: string;
  certifications: string;
  career_goals: string;
  preferences: string;
  contact: string;
  links: string;
  projects: string;
  achievements: string;
  interests: string;
  status: string;
  version: number;
  created_at: string;
  updated_at: string;
}

function toDomain(row: Row): UserProfile {
  return {
    id: row.id,
    userId: row.user_id,
    displayName: row.display_name,
    professionalSummary: row.professional_summary,
    currentRole: row.current_role,
    employmentStatus: row.employment_status as UserProfile["employmentStatus"],
    industry: row.industry,
    seniority: row.seniority,
    yearsOfExperience: row.years_of_experience,
    location: JSON.parse(row.location) as ProfileLocation,
    timezone: row.timezone,
    skills: JSON.parse(row.skills),
    education: JSON.parse(row.education),
    experience: JSON.parse(row.experience),
    certifications: JSON.parse(row.certifications),
    careerGoals: JSON.parse(row.career_goals),
    preferences: JSON.parse(row.preferences) as CareerPreferences,
    contact: { ...emptyContact(), ...JSON.parse(row.contact) },
    links: { ...emptyLinks(), ...JSON.parse(row.links) },
    projects: JSON.parse(row.projects),
    achievements: JSON.parse(row.achievements),
    interests: JSON.parse(row.interests),
    status: row.status as ProfileStatus,
    version: row.version,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function toRow(profile: UserProfile) {
  return {
    id: profile.id,
    userId: profile.userId,
    displayName: profile.displayName,
    professionalSummary: profile.professionalSummary,
    currentRole: profile.currentRole,
    employmentStatus: profile.employmentStatus,
    industry: profile.industry,
    seniority: profile.seniority,
    yearsOfExperience: profile.yearsOfExperience,
    location: JSON.stringify(profile.location),
    timezone: profile.timezone,
    skills: JSON.stringify(profile.skills),
    education: JSON.stringify(profile.education),
    experience: JSON.stringify(profile.experience),
    certifications: JSON.stringify(profile.certifications),
    careerGoals: JSON.stringify(profile.careerGoals),
    preferences: JSON.stringify(profile.preferences),
    contact: JSON.stringify(profile.contact),
    links: JSON.stringify(profile.links),
    projects: JSON.stringify(profile.projects),
    achievements: JSON.stringify(profile.achievements),
    interests: JSON.stringify(profile.interests),
    status: profile.status,
    version: profile.version,
    createdAt: profile.createdAt,
    updatedAt: profile.updatedAt,
  };
}

export class SqliteUserProfileRepository implements UserProfileRepository {
  constructor(private readonly db: Database.Database) {}

  async findByUserId(userId: string): Promise<UserProfile | null> {
    const row = this.db.prepare("SELECT * FROM user_profiles WHERE user_id = ?").get(userId) as
      | Row
      | undefined;
    return row ? toDomain(row) : null;
  }

  async insert(profile: UserProfile): Promise<void> {
    this.db
      .prepare(
        `INSERT INTO user_profiles (id, user_id, display_name, professional_summary, current_role, employment_status, industry, seniority, years_of_experience, location, timezone, skills, education, experience, certifications, career_goals, preferences, contact, links, projects, achievements, interests, status, version, created_at, updated_at)
         VALUES (@id, @userId, @displayName, @professionalSummary, @currentRole, @employmentStatus, @industry, @seniority, @yearsOfExperience, @location, @timezone, @skills, @education, @experience, @certifications, @careerGoals, @preferences, @contact, @links, @projects, @achievements, @interests, @status, @version, @createdAt, @updatedAt)`
      )
      .run(toRow(profile));
  }

  async update(profile: UserProfile): Promise<void> {
    this.db
      .prepare(
        `UPDATE user_profiles SET
           display_name = @displayName,
           professional_summary = @professionalSummary,
           current_role = @currentRole,
           employment_status = @employmentStatus,
           industry = @industry,
           seniority = @seniority,
           years_of_experience = @yearsOfExperience,
           location = @location,
           timezone = @timezone,
           skills = @skills,
           education = @education,
           experience = @experience,
           certifications = @certifications,
           career_goals = @careerGoals,
           preferences = @preferences,
           contact = @contact,
           links = @links,
           projects = @projects,
           achievements = @achievements,
           interests = @interests,
           status = @status,
           version = @version,
           updated_at = @updatedAt
         WHERE id = @id`
      )
      .run(toRow(profile));
  }
}
