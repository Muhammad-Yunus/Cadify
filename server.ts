import path from 'path';
import express from 'express';
import cookieParser from 'cookie-parser';
import multer from 'multer';
import { and, desc, eq } from 'drizzle-orm';
import { createServer as createViteServer } from 'vite';
import { db, dbDriver, ensureDatabaseSchema } from './src/db/index.ts';
import {
  projectFiles,
  projectMessages,
  projects,
  projectSnapshots,
  users,
} from './src/db/schema.ts';
import {
  AuthRequest,
  clearSessionCookie,
  hashPassword,
  requireAuth,
  setSessionCookie,
  signSessionToken,
  verifyPassword,
} from './src/lib/auth.ts';
import {
  getObjectFromRustFs,
  getRustFsBucket,
  isRustFsConfigured,
  putObjectInRustFs,
} from './src/lib/rustfs.ts';
import { parseStepToCadDocument } from './src/lib/cad/stepParser.ts';
import { parseDxfToCadDocument } from './src/lib/cad/dxfParser.ts';
import { parseSvgToCadDocument } from './src/lib/cad/svgParser.ts';
import { exportToDxf, exportToStep, exportToSvg } from './src/lib/cad/exporters.ts';
import {
  createEnclosureDocument,
  createFloorplanDocument,
} from './src/lib/cad/templates.ts';
import { projectImageTo2DCad, runCadAgenticChat } from './src/lib/geminiCad.ts';
import type { CadDocument, CadUnit, ProjectDomain } from './src/types/cad.ts';

const PORT = 3000;
const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '25mb' }));
app.use(cookieParser());

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 20 * 1024 * 1024 },
});

const DEFAULT_AVATAR = '/src/assets/images/avatar_architect_user_1796732723935.jpg';

async function getOwnedProject(projectId: number, userId: number) {
  const rows = await db
    .select()
    .from(projects)
    .where(and(eq(projects.id, projectId), eq(projects.userId, userId)))
    .limit(1);
  return rows[0] || null;
}

// ==================== AUTH ROUTES (PostgreSQL + scrypt, NO Firebase) ====================

app.post('/api/auth/register', async (req, res) => {
  try {
    await ensureDatabaseSchema();
    const email = String(req.body?.email || '').trim().toLowerCase();
    const name = String(req.body?.name || '').trim() || email.split('@')[0] || 'Engineer';
    const password = String(req.body?.password || '');

    if (!email || !email.includes('@')) {
      res.status(400).json({ error: 'Valid email address is required' });
      return;
    }
    if (password.length < 6) {
      res.status(400).json({ error: 'Password must be at least 6 characters' });
      return;
    }

    const existing = await db.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);
    if (existing.length > 0) {
      res.status(409).json({ error: 'Account with this email already exists' });
      return;
    }

    const inserted = await db
      .insert(users)
      .values({
        email,
        name,
        passwordHash: hashPassword(password),
        avatarUrl: DEFAULT_AVATAR,
      })
      .returning({
        id: users.id,
        email: users.email,
        name: users.name,
        avatarUrl: users.avatarUrl,
      });

    const user = inserted[0];

    // Seed user's initial workspace projects (1 Floorplan + 1 Electronics Enclosure)
    const fpDoc = createFloorplanDocument('apartment');
    const encDoc = createEnclosureDocument('iot_case');
    await db.insert(projects).values([
      {
        userId: user.id,
        name: 'My Home',
        domain: 'floorplan',
        unit: 'cm',
        document: fpDoc,
      },
      {
        userId: user.id,
        name: 'IoT Aluminum Enclosure',
        domain: 'enclosure',
        unit: 'mm',
        document: encDoc,
      },
    ]);

    const token = signSessionToken(user.id, user.email);
    setSessionCookie(res, token);
    res.status(201).json({ user, token });
  } catch (err) {
    console.error('Register error:', err);
    res.status(500).json({ error: 'Failed to create account' });
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    await ensureDatabaseSchema();
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');

    if (!email || !password) {
      res.status(400).json({ error: 'Email and password are required' });
      return;
    }

    const found = await db.select().from(users).where(eq(users.email, email)).limit(1);
    if (!found.length || !verifyPassword(password, found[0].passwordHash)) {
      res.status(401).json({ error: 'Invalid email or password' });
      return;
    }

    const user = {
      id: found[0].id,
      email: found[0].email,
      name: found[0].name,
      avatarUrl: found[0].avatarUrl,
    };
    const token = signSessionToken(user.id, user.email);
    setSessionCookie(res, token);
    res.json({ user, token });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Sign in failed' });
  }
});

app.post('/api/auth/logout', (_req, res) => {
  clearSessionCookie(res);
  res.json({ ok: true });
});

app.get('/api/auth/me', requireAuth, (req: AuthRequest, res) => {
  res.json({ user: req.authUser });
});

// ==================== STORAGE & PROJECTS ====================

app.get('/api/storage-status', requireAuth, (_req, res) => {
  res.json({
    dbDriver: dbDriver === 'pg' ? 'PostgreSQL (External Pool)' : 'PostgreSQL (Persistent PGlite)',
    storageBackend: isRustFsConfigured() ? 'RustFS S3 Cluster' : 'RustFS Local Object Vault',
    bucket: getRustFsBucket(),
  });
});

app.get('/api/projects', requireAuth, async (req: AuthRequest, res) => {
  try {
    const list = await db
      .select({
        id: projects.id,
        userId: projects.userId,
        name: projects.name,
        domain: projects.domain,
        unit: projects.unit,
        document: projects.document,
        createdAt: projects.createdAt,
        updatedAt: projects.updatedAt,
      })
      .from(projects)
      .where(eq(projects.userId, req.authUser!.id))
      .orderBy(desc(projects.updatedAt));

    res.json({ projects: list });
  } catch (err) {
    console.error('List projects error:', err);
    res.status(500).json({ error: 'Failed to load projects' });
  }
});

app.post('/api/projects', requireAuth, async (req: AuthRequest, res) => {
  try {
    const name = String(req.body?.name || '').trim() || 'Untitled CAD';
    const domain: ProjectDomain = req.body?.domain === 'enclosure' ? 'enclosure' : 'floorplan';
    const template = req.body?.template === 'starter' ? 'starter' : 'blank';

    const doc =
      domain === 'floorplan'
        ? createFloorplanDocument(template === 'starter' ? 'apartment' : 'blank')
        : createEnclosureDocument(template === 'starter' ? 'iot_case' : 'blank');

    const inserted = await db
      .insert(projects)
      .values({
        userId: req.authUser!.id,
        name,
        domain,
        unit: doc.unit,
        document: doc,
      })
      .returning();

    res.status(201).json({ project: inserted[0] });
  } catch (err) {
    console.error('Create project error:', err);
    res.status(500).json({ error: 'Failed to create project' });
  }
});

app.get('/api/projects/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const projectId = Number(req.params.id);
    const proj = await getOwnedProject(projectId, req.authUser!.id);
    if (!proj) {
      res.status(404).json({ error: 'Project not found' });
      return;
    }

    const files = await db
      .select()
      .from(projectFiles)
      .where(eq(projectFiles.projectId, projectId))
      .orderBy(desc(projectFiles.createdAt));

    const messages = await db
      .select()
      .from(projectMessages)
      .where(eq(projectMessages.projectId, projectId))
      .orderBy(projectMessages.createdAt);

    const snapshots = await db
      .select()
      .from(projectSnapshots)
      .where(eq(projectSnapshots.projectId, projectId))
      .orderBy(desc(projectSnapshots.createdAt));

    res.json({ project: proj, files, messages, snapshots });
  } catch (err) {
    console.error('Get project error:', err);
    res.status(500).json({ error: 'Failed to load project details' });
  }
});

app.patch('/api/projects/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const projectId = Number(req.params.id);
    const proj = await getOwnedProject(projectId, req.authUser!.id);
    if (!proj) {
      res.status(404).json({ error: 'Project not found' });
      return;
    }

    const nextName = typeof req.body?.name === 'string' && req.body.name.trim()
      ? req.body.name.trim()
      : proj.name;
    const nextDoc = (req.body?.document as CadDocument | undefined) || proj.document;
    const nextDomain = nextDoc.domain || proj.domain;
    const nextUnit = nextDoc.unit || proj.unit;

    const updated = await db
      .update(projects)
      .set({
        name: nextName,
        domain: nextDomain,
        unit: nextUnit,
        document: nextDoc,
        updatedAt: new Date(),
      })
      .where(eq(projects.id, projectId))
      .returning();

    res.json({ project: updated[0] });
  } catch (err) {
    console.error('Update project error:', err);
    res.status(500).json({ error: 'Failed to save project' });
  }
});

app.delete('/api/projects/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const projectId = Number(req.params.id);
    const proj = await getOwnedProject(projectId, req.authUser!.id);
    if (!proj) {
      res.status(404).json({ error: 'Project not found' });
      return;
    }
    await db.delete(projects).where(eq(projects.id, projectId));
    res.json({ ok: true });
  } catch (err) {
    console.error('Delete project error:', err);
    res.status(500).json({ error: 'Failed to delete project' });
  }
});

// ==================== SNAPSHOTS ====================

app.post('/api/projects/:id/snapshots', requireAuth, async (req: AuthRequest, res) => {
  try {
    const projectId = Number(req.params.id);
    const proj = await getOwnedProject(projectId, req.authUser!.id);
    if (!proj) {
      res.status(404).json({ error: 'Project not found' });
      return;
    }
    const label = String(req.body?.label || '').trim() || `Revision ${new Date().toLocaleTimeString()}`;
    const doc = (req.body?.document as CadDocument) || proj.document;
    const inserted = await db
      .insert(projectSnapshots)
      .values({ projectId, label, document: doc })
      .returning();
    res.status(201).json({ snapshot: inserted[0] });
  } catch (err) {
    console.error('Snapshot error:', err);
    res.status(500).json({ error: 'Failed to create snapshot' });
  }
});

app.post('/api/projects/:id/snapshots/:snapshotId/restore', requireAuth, async (req: AuthRequest, res) => {
  try {
    const projectId = Number(req.params.id);
    const snapshotId = Number(req.params.snapshotId);
    const proj = await getOwnedProject(projectId, req.authUser!.id);
    if (!proj) {
      res.status(404).json({ error: 'Project not found' });
      return;
    }
    const snaps = await db
      .select()
      .from(projectSnapshots)
      .where(and(eq(projectSnapshots.id, snapshotId), eq(projectSnapshots.projectId, projectId)))
      .limit(1);
    if (!snaps.length) {
      res.status(404).json({ error: 'Snapshot not found' });
      return;
    }
    const restoredDoc = snaps[0].document;
    const updated = await db
      .update(projects)
      .set({
        domain: restoredDoc.domain,
        unit: restoredDoc.unit,
        document: restoredDoc,
        updatedAt: new Date(),
      })
      .where(eq(projects.id, projectId))
      .returning();
    res.json({ project: updated[0] });
  } catch (err) {
    console.error('Restore snapshot error:', err);
    res.status(500).json({ error: 'Failed to restore snapshot' });
  }
});

// ==================== REAL CAD FILE IMPORT (.STEP / .DXF / .SVG -> RUSTFS + PARSER) ====================

app.post('/api/projects/:id/import-cad', requireAuth, upload.single('file'), async (req: AuthRequest, res) => {
  try {
    const projectId = Number(req.params.id);
    const proj = await getOwnedProject(projectId, req.authUser!.id);
    if (!proj) {
      res.status(404).json({ error: 'Project not found' });
      return;
    }
    if (!req.file) {
      res.status(400).json({ error: 'CAD file is required' });
      return;
    }

    const ext = path.extname(req.file.originalname).toLowerCase();
    const textContent = req.file.buffer.toString('utf8');

    let parsed: { document: CadDocument; summary: string };
    if (ext === '.step' || ext === '.stp') {
      parsed = parseStepToCadDocument(textContent, req.file.originalname);
    } else if (ext === '.dxf') {
      parsed = parseDxfToCadDocument(textContent, req.file.originalname);
    } else if (ext === '.svg') {
      parsed = parseSvgToCadDocument(textContent, req.file.originalname);
    } else {
      res.status(400).json({ error: 'Unsupported CAD file format. Upload .step, .stp, .dxf, or .svg.' });
      return;
    }

    const safeFileName = req.file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_');
    const objectKey = `users/${req.authUser!.id}/projects/${projectId}/sources/${Date.now()}-${safeFileName}`;
    const stored = await putObjectInRustFs({
      objectKey,
      body: req.file.buffer,
      contentType: req.file.mimetype || 'application/octet-stream',
    });

    const [fileRow] = await db
      .insert(projectFiles)
      .values({
        projectId,
        userId: req.authUser!.id,
        fileName: req.file.originalname,
        mimeType: req.file.mimetype || 'application/step',
        sizeBytes: req.file.size,
        fileKind: 'source_cad',
        storageBackend: stored.storageBackend,
        objectKey: stored.objectKey,
        bucket: stored.bucket,
      })
      .returning();

    const [updatedProject] = await db
      .update(projects)
      .set({
        domain: parsed.document.domain,
        unit: parsed.document.unit,
        document: parsed.document,
        updatedAt: new Date(),
      })
      .where(eq(projects.id, projectId))
      .returning();

    await db.insert(projectSnapshots).values({
      projectId,
      label: `Imported ${req.file.originalname}`,
      document: parsed.document,
    });

    const [msgRow] = await db
      .insert(projectMessages)
      .values({
        projectId,
        userId: req.authUser!.id,
        role: 'assistant',
        content: parsed.summary,
        metadata: {
          attachmentFileId: fileRow.id,
          attachmentName: fileRow.fileName,
          questions: parsed.document.pendingQuestions,
        },
      })
      .returning();

    res.json({
      project: updatedProject,
      file: fileRow,
      message: msgRow,
      summary: parsed.summary,
    });
  } catch (err: unknown) {
    console.error('Import CAD error:', err);
    const msg = err instanceof Error ? err.message : 'Failed to parse CAD file';
    res.status(400).json({ error: msg });
  }
});

// ==================== AI VISION PROJECTION FROM SKETCH / PRODUCT PHOTO ====================

app.post('/api/projects/:id/ai-project-image', requireAuth, upload.single('image'), async (req: AuthRequest, res) => {
  try {
    const projectId = Number(req.params.id);
    const proj = await getOwnedProject(projectId, req.authUser!.id);
    if (!proj) {
      res.status(404).json({ error: 'Project not found' });
      return;
    }
    if (!req.file) {
      res.status(400).json({ error: 'Image file is required' });
      return;
    }

    const domain: ProjectDomain =
      req.body?.domain === 'enclosure' || req.body?.domain === 'floorplan'
        ? req.body.domain
        : (proj.domain as ProjectDomain);
    const unit = (req.body?.unit as CadUnit) || (domain === 'floorplan' ? 'cm' : 'mm');
    const knownWidth = req.body?.knownWidth ? parseFloat(req.body.knownWidth) : undefined;
    const knownDepth = req.body?.knownDepth ? parseFloat(req.body.knownDepth) : undefined;
    const knownHeight = req.body?.knownHeight ? parseFloat(req.body.knownHeight) : undefined;
    const wallThickness = req.body?.wallThickness ? parseFloat(req.body.wallThickness) : undefined;
    const userNotes = typeof req.body?.notes === 'string' ? req.body.notes : undefined;

    const safeFileName = req.file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_');
    const objectKey = `users/${req.authUser!.id}/projects/${projectId}/images/${Date.now()}-${safeFileName}`;
    const stored = await putObjectInRustFs({
      objectKey,
      body: req.file.buffer,
      contentType: req.file.mimetype || 'image/png',
    });

    const [fileRow] = await db
      .insert(projectFiles)
      .values({
        projectId,
        userId: req.authUser!.id,
        fileName: req.file.originalname,
        mimeType: req.file.mimetype || 'image/png',
        sizeBytes: req.file.size,
        fileKind: 'source_image',
        storageBackend: stored.storageBackend,
        objectKey: stored.objectKey,
        bucket: stored.bucket,
      })
      .returning();

    const projection = await projectImageTo2DCad({
      imageBuffer: req.file.buffer,
      mimeType: req.file.mimetype || 'image/png',
      domain,
      unit,
      knownWidth: Number.isFinite(knownWidth) ? knownWidth : undefined,
      knownDepth: Number.isFinite(knownDepth) ? knownDepth : undefined,
      knownHeight: Number.isFinite(knownHeight) ? knownHeight : undefined,
      wallThickness: Number.isFinite(wallThickness) ? wallThickness : undefined,
      userNotes,
    });

    const [updatedProject] = await db
      .update(projects)
      .set({
        domain: projection.document.domain,
        unit: projection.document.unit,
        document: projection.document,
        updatedAt: new Date(),
      })
      .where(eq(projects.id, projectId))
      .returning();

    await db.insert(projectSnapshots).values({
      projectId,
      label: `AI Projection: ${req.file.originalname}`,
      document: projection.document,
    });

    await db.insert(projectMessages).values({
      projectId,
      userId: req.authUser!.id,
      role: 'user',
      content: `Project 2D CAD from "${req.file.originalname}"${userNotes ? ` — ${userNotes}` : ''}`,
      metadata: {
        attachmentFileId: fileRow.id,
        attachmentName: fileRow.fileName,
      },
    });

    const [assistantMsg] = await db
      .insert(projectMessages)
      .values({
        projectId,
        userId: req.authUser!.id,
        role: 'assistant',
        content: projection.summary,
        metadata: {
          questions: projection.questions,
        },
      })
      .returning();

    res.json({
      project: updatedProject,
      file: fileRow,
      message: assistantMsg,
      questions: projection.questions,
    });
  } catch (err: unknown) {
    console.error('AI image projection error:', err);
    const msg = err instanceof Error ? err.message : 'AI projection failed';
    res.status(500).json({ error: msg });
  }
});

// ==================== AGENTIC AI CHAT & Q&A ====================

app.post('/api/projects/:id/chat', requireAuth, upload.single('image'), async (req: AuthRequest, res) => {
  try {
    const projectId = Number(req.params.id);
    const proj = await getOwnedProject(projectId, req.authUser!.id);
    if (!proj) {
      res.status(404).json({ error: 'Project not found' });
      return;
    }

    const messageText = String(req.body?.message || '').trim();
    if (!messageText && !req.file) {
      res.status(400).json({ error: 'Message or image is required' });
      return;
    }

    let attachmentFileId: number | undefined;
    let attachmentName: string | undefined;
    let imageAttachment: { buffer: Buffer; mimeType: string } | undefined;

    if (req.file) {
      const safeFileName = req.file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_');
      const objectKey = `users/${req.authUser!.id}/projects/${projectId}/chat/${Date.now()}-${safeFileName}`;
      const stored = await putObjectInRustFs({
        objectKey,
        body: req.file.buffer,
        contentType: req.file.mimetype || 'image/png',
      });
      const [fileRow] = await db
        .insert(projectFiles)
        .values({
          projectId,
          userId: req.authUser!.id,
          fileName: req.file.originalname,
          mimeType: req.file.mimetype || 'image/png',
          sizeBytes: req.file.size,
          fileKind: 'source_image',
          storageBackend: stored.storageBackend,
          objectKey: stored.objectKey,
          bucket: stored.bucket,
        })
        .returning();
      attachmentFileId = fileRow.id;
      attachmentName = fileRow.fileName;
      imageAttachment = { buffer: req.file.buffer, mimeType: req.file.mimetype || 'image/png' };
    }

    const recentMsgs = await db
      .select()
      .from(projectMessages)
      .where(eq(projectMessages.projectId, projectId))
      .orderBy(projectMessages.createdAt);

    const [userMsgRow] = await db
      .insert(projectMessages)
      .values({
        projectId,
        userId: req.authUser!.id,
        role: 'user',
        content: messageText || `Analyze uploaded image "${attachmentName}"`,
        metadata: attachmentFileId ? { attachmentFileId, attachmentName } : undefined,
      })
      .returning();

    const agentResult = await runCadAgenticChat({
      projectName: proj.name,
      document: proj.document,
      userMessage: messageText || `Analyze uploaded image "${attachmentName}" and update the 2D CAD drawing.`,
      history: recentMsgs.map((m) => ({
        role: m.role === 'assistant' ? 'assistant' : 'user',
        content: m.content,
      })),
      imageAttachment,
    });

    const [updatedProject] = await db
      .update(projects)
      .set({
        document: agentResult.updatedDocument,
        updatedAt: new Date(),
      })
      .where(eq(projects.id, projectId))
      .returning();

    const [assistantMsgRow] = await db
      .insert(projectMessages)
      .values({
        projectId,
        userId: req.authUser!.id,
        role: 'assistant',
        content: agentResult.reply,
        metadata: {
          toolActions: agentResult.toolActions,
          questions: agentResult.questions,
        },
      })
      .returning();

    res.json({
      project: updatedProject,
      userMessage: userMsgRow,
      assistantMessage: assistantMsgRow,
    });
  } catch (err: unknown) {
    console.error('Agentic chat error:', err);
    const msg = err instanceof Error ? err.message : 'AI agent request failed';
    res.status(500).json({ error: msg });
  }
});

app.post('/api/projects/:id/qna-answer', requireAuth, async (req: AuthRequest, res) => {
  try {
    const projectId = Number(req.params.id);
    const proj = await getOwnedProject(projectId, req.authUser!.id);
    if (!proj) {
      res.status(404).json({ error: 'Project not found' });
      return;
    }

    const answers = (req.body?.answers || {}) as Record<string, string>;
    const doc = JSON.parse(JSON.stringify(proj.document)) as CadDocument;

    const answeredSummaryLines: string[] = [];
    doc.pendingQuestions = doc.pendingQuestions.map((q) => {
      const val = answers[q.id];
      if (val && String(val).trim()) {
        answeredSummaryLines.push(`${q.question} -> ${val}${q.unit ? ' ' + q.unit : ''}`);
        return { ...q, answer: String(val).trim(), answered: true };
      }
      return q;
    });

    if (answeredSummaryLines.length === 0) {
      res.status(400).json({ error: 'Please fill at least one Q&A answer' });
      return;
    }

    const agentResult = await runCadAgenticChat({
      projectName: proj.name,
      document: doc,
      userMessage: `Apply these verified user Q&A measurements to update the 2D CAD drawing accurately:\n${answeredSummaryLines.join('\n')}`,
      history: [],
    });

    const [updatedProject] = await db
      .update(projects)
      .set({
        document: agentResult.updatedDocument,
        updatedAt: new Date(),
      })
      .where(eq(projects.id, projectId))
      .returning();

    const [assistantMsg] = await db
      .insert(projectMessages)
      .values({
        projectId,
        userId: req.authUser!.id,
        role: 'assistant',
        content: agentResult.reply,
        metadata: {
          toolActions: agentResult.toolActions,
          questions: agentResult.questions,
        },
      })
      .returning();

    res.json({
      project: updatedProject,
      assistantMessage: assistantMsg,
    });
  } catch (err: unknown) {
    console.error('QnA answer error:', err);
    const msg = err instanceof Error ? err.message : 'Failed to apply Q&A answers';
    res.status(500).json({ error: msg });
  }
});

// ==================== CAD & IMAGE EXPORT (DXF / STEP / SVG / PNG -> RUSTFS) ====================

app.post('/api/projects/:id/export', requireAuth, async (req: AuthRequest, res) => {
  try {
    const projectId = Number(req.params.id);
    const proj = await getOwnedProject(projectId, req.authUser!.id);
    if (!proj) {
      res.status(404).json({ error: 'Project not found' });
      return;
    }

    const format = String(req.body?.format || 'dxf').toLowerCase();
    const blueprint = Boolean(req.body?.blueprint);
    const doc = (req.body?.document as CadDocument) || proj.document;
    const baseName = proj.name.replace(/[^a-zA-Z0-9._-]+/g, '_') || 'cadify_cad';

    let buffer: Buffer;
    let mimeType = 'application/octet-stream';
    let fileName = `${baseName}.${format}`;
    let fileKind: 'export_cad' | 'export_image' = 'export_cad';

    if (format === 'dxf') {
      buffer = Buffer.from(exportToDxf(doc, proj.name), 'utf8');
      mimeType = 'application/dxf';
    } else if (format === 'step' || format === 'stp') {
      fileName = `${baseName}.step`;
      buffer = Buffer.from(exportToStep(doc, proj.name), 'utf8');
      mimeType = 'application/step';
    } else if (format === 'svg') {
      buffer = Buffer.from(exportToSvg(doc, proj.name, { blueprint }), 'utf8');
      mimeType = 'image/svg+xml';
      fileKind = 'export_image';
    } else if (format === 'png') {
      const pngBase64 = String(req.body?.pngDataUrl || '').replace(/^data:image\/png;base64,/, '');
      if (!pngBase64) {
        res.status(400).json({ error: 'PNG image data is required' });
        return;
      }
      buffer = Buffer.from(pngBase64, 'base64');
      mimeType = 'image/png';
      fileKind = 'export_image';
    } else {
      res.status(400).json({ error: 'Unsupported export format' });
      return;
    }

    const objectKey = `users/${req.authUser!.id}/projects/${projectId}/exports/${Date.now()}-${fileName}`;
    const stored = await putObjectInRustFs({
      objectKey,
      body: buffer,
      contentType: mimeType,
    });

    const [fileRow] = await db
      .insert(projectFiles)
      .values({
        projectId,
        userId: req.authUser!.id,
        fileName,
        mimeType,
        sizeBytes: buffer.length,
        fileKind,
        storageBackend: stored.storageBackend,
        objectKey: stored.objectKey,
        bucket: stored.bucket,
      })
      .returning();

    res.json({
      file: fileRow,
      downloadUrl: `/api/files/${fileRow.id}/download`,
    });
  } catch (err) {
    console.error('Export error:', err);
    res.status(500).json({ error: 'Failed to export drawing' });
  }
});

app.get('/api/files/:fileId/download', requireAuth, async (req: AuthRequest, res) => {
  try {
    const fileId = Number(req.params.fileId);
    const rows = await db
      .select()
      .from(projectFiles)
      .where(and(eq(projectFiles.id, fileId), eq(projectFiles.userId, req.authUser!.id)))
      .limit(1);

    if (!rows.length) {
      res.status(404).json({ error: 'File not found' });
      return;
    }

    const file = rows[0];
    const buf = await getObjectFromRustFs({
      storageBackend: file.storageBackend,
      bucket: file.bucket,
      objectKey: file.objectKey,
    });

    res.setHeader('Content-Type', file.mimeType);
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${file.fileName.replace(/"/g, '')}"`
    );
    res.send(buf);
  } catch (err) {
    console.error('Download file error:', err);
    res.status(500).json({ error: 'Failed to retrieve file from storage' });
  }
});

// ==================== SERVER STARTUP & VITE MIDDLEWARE ====================

async function startServer() {
  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Cadify CAD server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
