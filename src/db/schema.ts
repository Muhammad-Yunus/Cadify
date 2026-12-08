import { relations } from 'drizzle-orm';
import {
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';
import type { AiQuestion, CadDocument, ToolActionSummary } from '../types/cad.ts';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  email: text('email').notNull().unique(),
  name: text('name').notNull(),
  passwordHash: text('password_hash').notNull(),
  avatarUrl: text('avatar_url'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const projects = pgTable('projects', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  name: text('name').notNull(),
  domain: text('domain').notNull(), // 'floorplan' | 'enclosure'
  unit: text('unit').notNull(), // 'mm' | 'cm' | 'm' | 'in'
  document: jsonb('document').$type<CadDocument>().notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const projectFiles = pgTable('project_files', {
  id: serial('id').primaryKey(),
  projectId: integer('project_id')
    .references(() => projects.id, { onDelete: 'cascade' })
    .notNull(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  fileName: text('file_name').notNull(),
  mimeType: text('mime_type').notNull(),
  sizeBytes: integer('size_bytes').notNull(),
  fileKind: text('file_kind').notNull(), // 'source_cad' | 'source_image' | 'export_cad' | 'export_image'
  storageBackend: text('storage_backend').notNull(), // 'rustfs' | 'local-object-store'
  objectKey: text('object_key').notNull(),
  bucket: text('bucket').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const projectMessages = pgTable('project_messages', {
  id: serial('id').primaryKey(),
  projectId: integer('project_id')
    .references(() => projects.id, { onDelete: 'cascade' })
    .notNull(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  role: text('role').notNull(),
  content: text('content').notNull(),
  metadata: jsonb('metadata').$type<{
    toolActions?: ToolActionSummary[];
    questions?: AiQuestion[];
    attachmentFileId?: number;
    attachmentName?: string;
  }>(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const projectSnapshots = pgTable('project_snapshots', {
  id: serial('id').primaryKey(),
  projectId: integer('project_id')
    .references(() => projects.id, { onDelete: 'cascade' })
    .notNull(),
  label: text('label').notNull(),
  document: jsonb('document').$type<CadDocument>().notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const usersRelations = relations(users, ({ many }) => ({
  projects: many(projects),
  files: many(projectFiles),
}));

export const projectsRelations = relations(projects, ({ one, many }) => ({
  owner: one(users, {
    fields: [projects.userId],
    references: [users.id],
  }),
  files: many(projectFiles),
  messages: many(projectMessages),
  snapshots: many(projectSnapshots),
}));
