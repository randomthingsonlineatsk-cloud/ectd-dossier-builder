// Classroom mode API: a Cloudflare Worker with a D1 database, shared by ten apps.
//   eCTD Dossier Builder:  routes under PREFIX (default /ectd/v1), tables ectd_*
//   Variations Classifier: routes under VC_PREFIX (default /vc/v1), tables vc_*
//   Labelling Workbench:   routes under LW_PREFIX (default /lw/v1), tables lw_* (assignments are drills, with text ids)
//   CDM Query & Edit-Check Console: routes under CDM_PREFIX (default /cdm/v1), tables cdm_* (missions M1 to M25)
//   SDTM Mapping Trainer: routes under SDTM_PREFIX (default /sdtm/v1), tables sdtm_* (missions S1 to S47)
//   Protocol Builder:     routes under PB_PREFIX (default /pb/v1), tables pb_* (missions M1 to M21; M16 to M21 are Investigator's Brochure missions)
//   Plain Language Lab:   routes under PL_PREFIX (default /pl/v1), tables pl_* (missions PL1 to PL19)
//   CSR & Narrative Studio: routes under CS_PREFIX (default /cs/v1), tables cs_* (missions CS1 to CS20)
//   Reporting Guideline Navigator: routes under RG_PREFIX (default /rg/v1), tables rg_* (missions RG1 to RG16)
//   Aggregate Report Planner: routes under ARP_PREFIX (default /arp/v1), tables arp_* (missions M1, P1, P2, B1, B2, D1)
// Instructors create a class and get a join code; students join with the code and their
// name, start assigned missions in the app, and submit their work. Instructors see scores,
// verify them in their own browser, and comment. Optional email reminders go out through
// Brevo on a schedule. The apps never see each other’s classes.
//
// Auth: a random bearer token per instructor (the class key) and per student; only SHA-256
// hashes of tokens are stored.

const MAX_PROJECT_BYTES = 1_500_000;
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const DIFFICULTIES = ['guided', 'standard', 'expert'];

// The apps this Worker serves. Each has its own route prefix and table prefix.
export function apps(env) {
  return [
    { id: 'ectd', prefix: env.PREFIX ?? '/ectd/v1', t: 'ectd_', service: 'ectd-classroom', thing: 'project', name: env.BREVO_SENDER_NAME ?? 'eCTD Dossier Builder',
      appUrl: env.APP_URL ?? 'https://randomthingsonlineatsk-cloud.github.io/ectd-dossier-builder/',
      missionOf: (p) => p?.project?.mission?.id ?? p?.project?.missionId },
    { id: 'vc', prefix: env.VC_PREFIX ?? '/vc/v1', t: 'vc_', service: 'vc-classroom', thing: 'case', name: 'Variations Classifier',
      appUrl: env.VC_APP_URL ?? 'https://randomthingsonlineatsk-cloud.github.io/variations-classifier/',
      missionOf: (p) => (p?.kind === 'variations-classifier/mission-submission' ? p?.case?.missionId : null) },
    { id: 'lw', prefix: env.LW_PREFIX ?? '/lw/v1', t: 'lw_', service: 'lw-classroom', thing: 'drill project', name: 'Labelling Workbench', textMissions: true, missionWord: 'Drill',
      appUrl: env.LW_APP_URL ?? 'https://randomthingsonlineatsk-cloud.github.io/labelling-workbench/',
      missionOf: (p) => (p?.kind === 'labelling-workbench/drill-submission' ? p?.project?.drill?.id : null) },
    { id: 'cdm', prefix: env.CDM_PREFIX ?? '/cdm/v1', t: 'cdm_', service: 'cdm-classroom', thing: 'mission project', name: 'CDM Query & Edit-Check Console', textMissions: true, missionPattern: /^M\d{1,2}$/,
      appUrl: env.CDM_APP_URL ?? 'https://randomthingsonlineatsk-cloud.github.io/cdm-query-console/',
      missionOf: (p) => (p?.kind === 'cdm-query-console/mission-submission' ? p?.missionId : null) },
    { id: 'sdtm', prefix: env.SDTM_PREFIX ?? '/sdtm/v1', t: 'sdtm_', service: 'sdtm-classroom', thing: 'mission project', name: 'SDTM Mapping Trainer', textMissions: true, missionPattern: /^S\d{1,2}$/,
      appUrl: env.SDTM_APP_URL ?? 'https://randomthingsonlineatsk-cloud.github.io/sdtm-mapping-trainer/',
      missionOf: (p) => (p?.kind === 'sdtm-mapping-trainer/mission-submission' ? p?.missionId : null) },
    { id: 'pb', prefix: env.PB_PREFIX ?? '/pb/v1', t: 'pb_', service: 'pb-classroom', thing: 'mission project', name: 'Protocol Builder', textMissions: true, missionPattern: /^M\d{1,2}$/,
      appUrl: env.PB_APP_URL ?? 'https://randomthingsonlineatsk-cloud.github.io/protocol-builder/',
      missionOf: (p) => (p?.kind === 'protocol-builder/mission-submission' ? p?.missionId : null) },
    { id: 'arp', prefix: env.ARP_PREFIX ?? '/arp/v1', t: 'arp_', service: 'arp-classroom', thing: 'mission project', name: 'Aggregate Report Planner', textMissions: true, missionPattern: /^(M1|P1|P2|B1|B2|D1)$/,
      appUrl: env.ARP_APP_URL ?? 'https://randomthingsonlineatsk-cloud.github.io/aggregate-report-planner/',
      missionOf: (p) => (p?.kind === 'aggregate-planner/mission-submission' ? p?.missionId : null) },
    { id: 'pl', prefix: env.PL_PREFIX ?? '/pl/v1', t: 'pl_', service: 'pl-classroom', thing: 'mission project', name: 'Plain Language Lab', textMissions: true, missionPattern: /^PL\d{1,2}$/,
      appUrl: env.PL_APP_URL ?? 'https://randomthingsonlineatsk-cloud.github.io/plain-language-lab/',
      missionOf: (p) => (p?.kind === 'plain-language-lab/mission-submission' ? p?.missionId : null) },
    { id: 'cs', prefix: env.CS_PREFIX ?? '/cs/v1', t: 'cs_', service: 'cs-classroom', thing: 'mission project', name: 'CSR & Narrative Studio', textMissions: true, missionPattern: /^CS\d{1,2}$/,
      appUrl: env.CS_APP_URL ?? 'https://randomthingsonlineatsk-cloud.github.io/csr-narrative-studio/',
      missionOf: (p) => (p?.kind === 'csr-narrative-studio/mission-submission' ? p?.missionId : null) },
    { id: 'rg', prefix: env.RG_PREFIX ?? '/rg/v1', t: 'rg_', service: 'rg-classroom', thing: 'mission project', name: 'Reporting Guideline Navigator', textMissions: true, missionPattern: /^RG\d{1,2}$/,
      appUrl: env.RG_APP_URL ?? 'https://randomthingsonlineatsk-cloud.github.io/reporting-guideline-navigator/',
      missionOf: (p) => (p?.kind === 'reporting-guideline-navigator/mission-submission' ? p?.missionId : null) },
  ];
}

const now = () => new Date().toISOString();
const randomId = (prefix) => `${prefix}_${[...crypto.getRandomValues(new Uint8Array(9))].map((b) => b.toString(16).padStart(2, '0')).join('')}`;
const randomToken = () => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const joinCode = () => [...crypto.getRandomValues(new Uint8Array(6))].map((b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join('');

async function sha256Hex(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

const clean = (s, max = 200) => String(s ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max);
const json = (data, status = 200, headers = {}) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', ...headers } });
const parseJSON = (s, fallback = null) => { try { return s ? JSON.parse(s) : fallback; } catch { return fallback; } };

function corsHeaders(request, env) {
  const origin = request.headers.get('origin') ?? '';
  const allowed = String(env.ALLOWED_ORIGINS ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  const ok = allowed.includes('*') || allowed.includes(origin) || /^http:\/\/localhost(:\d+)?$/.test(origin);
  return ok ? { 'access-control-allow-origin': origin || '*', 'access-control-allow-headers': 'authorization, content-type', 'access-control-allow-methods': 'GET, POST, PATCH, DELETE, OPTIONS', 'access-control-max-age': '86400', vary: 'origin' } : {};
}

async function body(request) {
  const len = Number(request.headers.get('content-length') ?? 0);
  if (len > MAX_PROJECT_BYTES + 200_000) throw new HttpError(413, 'The request is too large.');
  try { return await request.json(); } catch { throw new HttpError(400, 'The request body must be JSON.'); }
}

function bearer(request) {
  const h = request.headers.get('authorization') ?? '';
  const m = h.match(/^Bearer\s+(.+)$/i);
  if (!m) throw new HttpError(401, 'Sign in to the class first.');
  return m[1].trim();
}

// Resolves the caller: { role: 'instructor', cls } or { role: 'student', member, cls }.
async function who(request, env, t) {
  const hash = await sha256Hex(bearer(request));
  const cls = await env.DB.prepare(`SELECT * FROM ${t}classes WHERE instructor_key_hash = ?`).bind(hash).first();
  if (cls) return { role: 'instructor', cls };
  const member = await env.DB.prepare(`SELECT * FROM ${t}members WHERE token_hash = ?`).bind(hash).first();
  if (member) {
    const c = await env.DB.prepare(`SELECT * FROM ${t}classes WHERE id = ?`).bind(member.class_id).first();
    return { role: 'student', member, cls: c };
  }
  throw new HttpError(401, 'That key is not recognised. It may belong to a deleted class.');
}

const publicClass = (c) => ({ id: c.id, name: c.name, code: c.code, instructorName: c.instructor_name, createdAt: c.created_at });
const publicAssignment = (a) => ({ id: a.id, missionId: a.mission_id, difficulty: a.difficulty, dueAt: a.due_at, note: a.note ?? '', createdAt: a.created_at });
const publicSubmission = (s, withProject = false) => ({
  id: s.id, assignmentId: s.assignment_id, memberId: s.member_id, submittedAt: s.submitted_at, score: s.score, verifiedScore: s.verified_score,
  axes: parseJSON(s.axes), counts: parseJSON(s.counts), checks: parseJSON(s.checks), size: s.size, ...(withProject ? { project: parseJSON(s.project) } : {}),
});

async function leaderboard(env, classId, t) {
  // Best score per member per assignment (verified score wins over the reported one), summed.
  const rows = await env.DB.prepare(`
    SELECT m.id AS member_id, m.name AS name, s.assignment_id AS assignment_id,
           MAX(COALESCE(s.verified_score, s.score)) AS best
    FROM ${t}members m
    LEFT JOIN ${t}submissions s ON s.member_id = m.id
    WHERE m.class_id = ?
    GROUP BY m.id, s.assignment_id`).bind(classId).all();
  const byMember = new Map();
  for (const r of rows.results ?? []) {
    const e = byMember.get(r.member_id) ?? { memberId: r.member_id, name: r.name, total: 0, completed: 0 };
    if (r.assignment_id) { e.total += r.best ?? 0; e.completed += (r.best ?? 0) >= 80 ? 1 : 0; }
    byMember.set(r.member_id, e);
  }
  return [...byMember.values()].sort((a, b) => b.total - a.total || a.name.localeCompare(b.name)).map((e, i) => ({ rank: i + 1, ...e }));
}

async function submissionAccess(env, me, submissionId, t) {
  const s = await env.DB.prepare(`SELECT s.*, a.class_id FROM ${t}submissions s JOIN ${t}assignments a ON a.id = s.assignment_id WHERE s.id = ?`).bind(submissionId).first();
  if (!s || s.class_id !== me.cls.id) throw new HttpError(404, 'Submission not found.');
  if (me.role === 'student' && s.member_id !== me.member.id) throw new HttpError(403, 'You can only see your own submissions.');
  return s;
}

async function route(request, env, path, app) {
  const { t } = app;
  const method = request.method;
  const seg = path.split('/').filter(Boolean);

  if (method === 'GET' && seg.length === 1 && seg[0] === 'health') return json({ ok: true, service: app.service, time: now() });

  // Instructor creates a class.
  if (method === 'POST' && seg[0] === 'classes' && seg.length === 1) {
    const b = await body(request);
    const name = clean(b.name, 120);
    const instructorName = clean(b.instructorName, 120);
    if (!name || !instructorName) throw new HttpError(400, 'Give the class a name and your name.');
    const key = randomToken();
    const cls = { id: randomId('cls'), name, code: joinCode(), instructor_name: instructorName, instructor_email: clean(b.instructorEmail, 200) || null, instructor_key_hash: await sha256Hex(key), created_at: now() };
    for (let i = 0; i < 5; i++) {
      try {
        await env.DB.prepare(`INSERT INTO ${t}classes (id, name, code, instructor_name, instructor_email, instructor_key_hash, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)`)
          .bind(cls.id, cls.name, cls.code, cls.instructor_name, cls.instructor_email, cls.instructor_key_hash, cls.created_at).run();
        return json({ class: publicClass(cls), instructorKey: key }, 201);
      } catch (e) {
        if (!String(e.message).includes('UNIQUE')) throw e;
        cls.code = joinCode();
      }
    }
    throw new HttpError(500, 'Could not make a unique join code. Try again.');
  }

  // Student joins with a code.
  if (method === 'POST' && seg[0] === 'join' && seg.length === 1) {
    const b = await body(request);
    const code = clean(b.code, 12).toUpperCase().replace(/[^A-Z0-9]/g, '');
    const name = clean(b.name, 120);
    if (!code || !name) throw new HttpError(400, 'Enter the join code and your name.');
    const cls = await env.DB.prepare(`SELECT * FROM ${t}classes WHERE code = ?`).bind(code).first();
    if (!cls) throw new HttpError(404, 'No class has that join code.');
    const token = randomToken();
    const member = { id: randomId('mem'), class_id: cls.id, name, email: clean(b.email, 200) || null, user_id: clean(b.userId, 80) || null, token_hash: await sha256Hex(token), joined_at: now() };
    await env.DB.prepare(`INSERT INTO ${t}members (id, class_id, name, email, user_id, token_hash, joined_at) VALUES (?, ?, ?, ?, ?, ?, ?)`)
      .bind(member.id, member.class_id, member.name, member.email, member.user_id, member.token_hash, member.joined_at).run();
    return json({ class: publicClass(cls), member: { id: member.id, name: member.name }, token }, 201);
  }

  const me = await who(request, env, t);

  // The caller's view of the class.
  if (method === 'GET' && seg[0] === 'me' && seg.length === 1) {
    const assignments = (await env.DB.prepare(`SELECT * FROM ${t}assignments WHERE class_id = ? ORDER BY due_at`).bind(me.cls.id).all()).results.map(publicAssignment);
    const board = await leaderboard(env, me.cls.id, t);
    if (me.role === 'instructor') {
      const members = (await env.DB.prepare(`SELECT id, name, email, joined_at FROM ${t}members WHERE class_id = ? ORDER BY name`).bind(me.cls.id).all()).results
        .map((m) => ({ id: m.id, name: m.name, email: m.email, joinedAt: m.joined_at }));
      const subs = (await env.DB.prepare(`SELECT s.id, s.assignment_id, s.member_id, s.submitted_at, s.score, s.verified_score, s.axes, s.counts, s.checks, s.size
        FROM ${t}submissions s JOIN ${t}assignments a ON a.id = s.assignment_id WHERE a.class_id = ? ORDER BY s.submitted_at DESC`).bind(me.cls.id).all()).results.map((s) => publicSubmission(s));
      return json({ role: 'instructor', class: publicClass(me.cls), members, assignments, submissions: subs, leaderboard: board, reminders: !!env.BREVO_API_KEY });
    }
    const subs = (await env.DB.prepare(`SELECT * FROM ${t}submissions WHERE member_id = ? ORDER BY submitted_at DESC`).bind(me.member.id).all()).results.map((s) => publicSubmission(s));
    const ids = subs.map((s) => s.id);
    const comments = ids.length ? (await env.DB.prepare(`SELECT * FROM ${t}comments WHERE submission_id IN (${ids.map(() => '?').join(',')}) ORDER BY created_at`).bind(...ids).all()).results : [];
    return json({ role: 'student', class: publicClass(me.cls), member: { id: me.member.id, name: me.member.name }, assignments, submissions: subs,
      comments: comments.map((c) => ({ id: c.id, submissionId: c.submission_id, author: c.author, authorName: c.author_name, body: c.body, createdAt: c.created_at })), leaderboard: board });
  }

  // Instructor: assignments.
  if (seg[0] === 'assignments' && seg.length === 1 && method === 'POST') {
    if (me.role !== 'instructor') throw new HttpError(403, 'Only the instructor can set assignments.');
    const b = await body(request);
    const missionId = app.textMissions ? clean(b.missionId, 40) : Number(b.missionId);
    if (app.textMissions ? !(app.missionPattern ?? /^[a-z0-9-]{2,40}$/).test(missionId) : (!Number.isInteger(missionId) || missionId < 1 || missionId > 99)) throw new HttpError(400, app.textMissions ? 'Choose a drill.' : 'Choose a mission.');
    const difficulty = DIFFICULTIES.includes(b.difficulty) ? b.difficulty : 'standard';
    const due = new Date(b.dueAt);
    if (Number.isNaN(due.getTime())) throw new HttpError(400, 'Give a valid due date.');
    const a = { id: randomId('asg'), class_id: me.cls.id, mission_id: missionId, difficulty, due_at: due.toISOString(), note: clean(b.note, 500), created_at: now() };
    await env.DB.prepare(`INSERT INTO ${t}assignments (id, class_id, mission_id, difficulty, due_at, note, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)`)
      .bind(a.id, a.class_id, a.mission_id, a.difficulty, a.due_at, a.note, a.created_at).run();
    return json({ assignment: publicAssignment(a) }, 201);
  }
  if (seg[0] === 'assignments' && seg.length === 2 && method === 'DELETE') {
    if (me.role !== 'instructor') throw new HttpError(403, 'Only the instructor can remove assignments.');
    const r = await env.DB.prepare(`DELETE FROM ${t}assignments WHERE id = ? AND class_id = ?`).bind(seg[1], me.cls.id).run();
    if (!r.meta?.changes) throw new HttpError(404, 'Assignment not found.');
    await env.DB.prepare(`DELETE FROM ${t}submissions WHERE assignment_id = ?`).bind(seg[1]).run();
    return json({ ok: true });
  }

  // Student: submit a project for an assignment.
  if (seg[0] === 'assignments' && seg.length === 3 && seg[2] === 'submissions' && method === 'POST') {
    if (me.role !== 'student') throw new HttpError(403, 'Only students submit work.');
    const a = await env.DB.prepare(`SELECT * FROM ${t}assignments WHERE id = ? AND class_id = ?`).bind(seg[1], me.cls.id).first();
    if (!a) throw new HttpError(404, 'Assignment not found.');
    const b = await body(request);
    const project = JSON.stringify(b.project ?? null);
    if (!b.project || project.length > MAX_PROJECT_BYTES) throw new HttpError(413, `Project files are limited to ${Math.round(MAX_PROJECT_BYTES / 1000)} KB.`);
    const missionId = app.missionOf(b.project);
    if (String(missionId ?? '') !== String(a.mission_id)) throw new HttpError(400, `That ${app.thing} is not ${(app.missionWord ?? 'mission').toLowerCase()} ${a.mission_id}.`);
    const score = Math.max(0, Math.min(100, Math.round(Number(b.score) || 0)));
    const s = { id: randomId('sub'), assignment_id: a.id, member_id: me.member.id, submitted_at: now(), score, axes: JSON.stringify(b.axes ?? null), counts: JSON.stringify(b.counts ?? null), checks: JSON.stringify(b.checks ?? null), project, size: project.length };
    await env.DB.prepare(`INSERT INTO ${t}submissions (id, assignment_id, member_id, submitted_at, score, axes, counts, checks, project, size) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .bind(s.id, s.assignment_id, s.member_id, s.submitted_at, s.score, s.axes, s.counts, s.checks, s.project, s.size).run();
    return json({ submission: publicSubmission(s), late: s.submitted_at > a.due_at }, 201);
  }

  // One submission (with the project file), its verified score, and comments.
  if (seg[0] === 'submissions' && seg.length === 2 && method === 'GET') {
    const s = await submissionAccess(env, me, seg[1], t);
    const comments = (await env.DB.prepare(`SELECT * FROM ${t}comments WHERE submission_id = ? ORDER BY created_at`).bind(s.id).all()).results;
    return json({ submission: publicSubmission(s, true), comments: comments.map((c) => ({ id: c.id, author: c.author, authorName: c.author_name, body: c.body, createdAt: c.created_at })) });
  }
  if (seg[0] === 'submissions' && seg.length === 2 && method === 'PATCH') {
    if (me.role !== 'instructor') throw new HttpError(403, 'Only the instructor verifies scores.');
    const s = await submissionAccess(env, me, seg[1], t);
    const b = await body(request);
    const v = Math.max(0, Math.min(100, Math.round(Number(b.verifiedScore))));
    if (Number.isNaN(v)) throw new HttpError(400, 'Give a score from 0 to 100.');
    await env.DB.prepare(`UPDATE ${t}submissions SET verified_score = ? WHERE id = ?`).bind(v, s.id).run();
    return json({ ok: true, verifiedScore: v });
  }
  if (seg[0] === 'submissions' && seg.length === 3 && seg[2] === 'comments' && method === 'POST') {
    const s = await submissionAccess(env, me, seg[1], t);
    const b = await body(request);
    const text = clean(b.body, 2000);
    if (!text) throw new HttpError(400, 'Write a comment first.');
    const c = { id: randomId('cmt'), submission_id: s.id, author: me.role, author_name: me.role === 'instructor' ? me.cls.instructor_name : me.member.name, body: text, created_at: now() };
    await env.DB.prepare(`INSERT INTO ${t}comments (id, submission_id, author, author_name, body, created_at) VALUES (?, ?, ?, ?, ?, ?)`)
      .bind(c.id, c.submission_id, c.author, c.author_name, c.body, c.created_at).run();
    return json({ comment: { id: c.id, author: c.author, authorName: c.author_name, body: c.body, createdAt: c.created_at } }, 201);
  }

  // Instructor removes a student, or deletes the class.
  if (seg[0] === 'members' && seg.length === 2 && method === 'DELETE') {
    if (me.role !== 'instructor') throw new HttpError(403, 'Only the instructor can remove students.');
    const r = await env.DB.prepare(`DELETE FROM ${t}members WHERE id = ? AND class_id = ?`).bind(seg[1], me.cls.id).run();
    if (!r.meta?.changes) throw new HttpError(404, 'Student not found.');
    await env.DB.prepare(`DELETE FROM ${t}submissions WHERE member_id = ?`).bind(seg[1]).run();
    return json({ ok: true });
  }
  if (seg[0] === 'class' && seg.length === 1 && method === 'DELETE') {
    if (me.role !== 'instructor') throw new HttpError(403, 'Only the instructor can delete the class.');
    const id = me.cls.id;
    await env.DB.batch([
      env.DB.prepare(`DELETE FROM ${t}comments WHERE submission_id IN (SELECT s.id FROM ${t}submissions s JOIN ${t}assignments a ON a.id = s.assignment_id WHERE a.class_id = ?)`).bind(id),
      env.DB.prepare(`DELETE FROM ${t}submissions WHERE assignment_id IN (SELECT id FROM ${t}assignments WHERE class_id = ?)`).bind(id),
      env.DB.prepare(`DELETE FROM ${t}reminders WHERE assignment_id IN (SELECT id FROM ${t}assignments WHERE class_id = ?)`).bind(id),
      env.DB.prepare(`DELETE FROM ${t}assignments WHERE class_id = ?`).bind(id),
      env.DB.prepare(`DELETE FROM ${t}members WHERE class_id = ?`).bind(id),
      env.DB.prepare(`DELETE FROM ${t}classes WHERE id = ?`).bind(id),
    ]);
    return json({ ok: true });
  }

  throw new HttpError(404, 'Not found.');
}

// Reminders: students with an email address and no submission, for assignments due within
// REMINDER_HOURS (default 48). One reminder per student per assignment, for each app.
export async function sendReminders(env, at = new Date()) {
  if (!env.BREVO_API_KEY || !env.BREVO_SENDER_EMAIL) return { sent: 0, skipped: 'Brevo is not configured.' };
  let sent = 0; let candidates = 0;
  for (const app of apps(env)) {
    const r = await remindersFor(env, app, at);
    sent += r.sent; candidates += r.candidates;
  }
  return { sent, candidates };
}

async function remindersFor(env, app, at) {
  const { t } = app;
  const hours = Number(env.REMINDER_HOURS ?? 48);
  const until = new Date(at.getTime() + hours * 3600_000).toISOString();
  const rows = (await env.DB.prepare(`
    SELECT a.id AS assignment_id, a.mission_id, a.due_at, c.name AS class_name, m.id AS member_id, m.name, m.email
    FROM ${t}assignments a
    JOIN ${t}classes c ON c.id = a.class_id
    JOIN ${t}members m ON m.class_id = a.class_id
    WHERE a.due_at > ? AND a.due_at <= ? AND m.email IS NOT NULL
      AND NOT EXISTS (SELECT 1 FROM ${t}submissions s WHERE s.assignment_id = a.id AND s.member_id = m.id)
      AND NOT EXISTS (SELECT 1 FROM ${t}reminders r WHERE r.assignment_id = a.id AND r.member_id = m.id)
    LIMIT 200`).bind(at.toISOString(), until).all()).results ?? [];
  let sent = 0;
  for (const r of rows) {
    const appUrl = app.appUrl;
    const res = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: { 'api-key': env.BREVO_API_KEY, 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({
        sender: { email: env.BREVO_SENDER_EMAIL, name: app.name },
        to: [{ email: r.email, name: r.name }],
        subject: `Reminder: ${(app.missionWord ?? "mission").toLowerCase()} ${r.mission_id} for ${r.class_name} is due soon`,
        textContent: `Hello ${r.name},\n\n${app.missionWord ?? 'Mission'} ${r.mission_id} for ${r.class_name} is due on ${r.due_at.slice(0, 16).replace('T', ' ')} UTC and we have no submission from you yet.\n\nOpen the app, go to Classroom, and submit your ${app.thing} when you are ready: ${appUrl}#/classroom\n\nThis is a training exercise. All products and documents are fictional.`,
      }),
    });
    if (res.ok) {
      await env.DB.prepare(`INSERT OR IGNORE INTO ${t}reminders (assignment_id, member_id, sent_at) VALUES (?, ?, ?)`).bind(r.assignment_id, r.member_id, now()).run();
      sent++;
    }
  }
  return { sent, candidates: rows.length };
}

// A plain status page at the server's base address, so a person can see it is up. It checks the
// database live and lists the apps this server serves. It holds no class or student data.
async function statusPage(env, url) {
  const esc = (x) => String(x).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  let db = false, dbMs = 0;
  try { const t0 = Date.now(); await env.DB.prepare('SELECT 1 AS ok').first(); db = true; dbMs = Date.now() - t0; } catch { db = false; }
  const rows = [];
  for (const a of apps(env)) {
    let tables = false;
    try { await env.DB.prepare(`SELECT COUNT(*) AS n FROM ${a.t}classes`).first(); tables = true; } catch { tables = false; }
    rows.push(`<tr><td><a href="${esc(a.appUrl)}">${esc(a.name)}</a></td><td><a href="${esc(url.origin + a.prefix)}/health"><code>${esc(a.prefix)}/health</code></a></td><td class="${tables ? 'ok' : 'bad'}">${tables ? 'Ready' : 'Tables missing'}</td></tr>`);
  }
  const allOk = db && !rows.some((r) => r.includes('class="bad"'));
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>Classroom server status</title>
<style>:root{color-scheme:light dark;--bg:#f7f7f5;--fg:#1d1d1b;--mute:#5d5d58;--line:#d9d9d4;--ok:#1f7a3a;--bad:#b3261e}@media (prefers-color-scheme:dark){:root{--bg:#161615;--fg:#ececea;--mute:#a3a39e;--line:#3a3a37;--ok:#5cc27f;--bad:#f2867e}}
body{margin:0;background:var(--bg);color:var(--fg);font:15px/1.5 system-ui,sans-serif}main{max-width:720px;margin:0 auto;padding:32px 16px}h1{font-size:22px;margin:0 0 4px}.mute{color:var(--mute)}
.badge{display:inline-block;padding:4px 10px;border-radius:999px;font-weight:600;border:1px solid currentColor;margin:12px 0}.ok{color:var(--ok)}.bad{color:var(--bad)}
table{width:100%;border-collapse:collapse;margin-top:8px}th,td{text-align:left;padding:8px 6px;border-bottom:1px solid var(--line);vertical-align:top}th{font-size:12px;text-transform:uppercase;letter-spacing:.04em;color:var(--mute)}a{color:inherit}code{font-size:13px}
@media (max-width:560px){th:nth-child(2),td:nth-child(2){display:none}}</style></head><body><main>
<h1>Classroom server</h1><p class="mute">The shared classroom server for Khan Gulrez Shagufa Fazal Ahmed's training apps. Students and instructors use it through the Classroom tab inside each app; this page only shows that it is running.</p>
<p class="badge ${allOk ? 'ok' : 'bad'}">${allOk ? 'All systems working' : 'Something needs attention'}</p>
<p>Database: <span class="${db ? 'ok' : 'bad'}">${db ? `connected (answered in ${dbMs} ms)` : 'not reachable'}</span><br><span class="mute">Checked ${esc(now().replace('T', ' ').slice(0, 19))} UTC. Reload the page to check again.</span></p>
<table><thead><tr><th>App</th><th>Health check</th><th>Classroom tables</th></tr></thead><tbody>${rows.join('')}</tbody></table>
<p class="mute" style="margin-top:24px">All study data in these apps is fictional. Built by Khan Gulrez Shagufa Fazal Ahmed.</p></main></body></html>`;
  return new Response(html, { status: allOk ? 200 : 503, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' } });
}

export default {
  async fetch(request, env) {
    const cors = corsHeaders(request, env);
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    const url = new URL(request.url);
    if (request.method === 'GET' && (url.pathname === '/' || url.pathname === '')) return statusPage(env, url);
    const app = apps(env).find((a) => url.pathname === a.prefix || url.pathname.startsWith(`${a.prefix}/`));
    if (!app) return json({ error: 'Not found.' }, 404, cors);
    try {
      const res = await route(request, env, url.pathname.slice(app.prefix.length), app);
      for (const [k, v] of Object.entries(cors)) res.headers.set(k, v);
      return res;
    } catch (e) {
      const status = e instanceof HttpError ? e.status : 500;
      if (status === 500) console.error(e);
      return json({ error: status === 500 ? 'Something went wrong on the classroom server.' : e.message }, status, cors);
    }
  },
  async scheduled(event, env, ctx) {
    ctx.waitUntil(sendReminders(env, new Date(event.scheduledTime)));
  },
};
