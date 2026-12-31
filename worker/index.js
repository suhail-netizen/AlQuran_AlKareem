// ------------------------------------------------------------------
// The site's only server code: it stores the scholars' review of the hadith readings
// (page: launcher/review/hadith/, Suhail's request of 31 Dec 2026). Everything else on app.mutasami.sa
// is static files, which Cloudflare serves without running this.
//
// Storage: one SQLite Durable Object ("review"). No accounts: the scholars' link carries a key after #k=,
// the results link another one. Only their SHA-256 hashes are here, because the repository is public.
// To cancel a link, put a new hash (printf %s 'NEWKEY' | sha256sum). Saved work stays.
//
// A reviewer signs in with name and contact (mobile or email). The same contact opens the same work on
// another device. Reviewers see only what is reviewed or in progress, never each other's names or comments
// (Suhail's choice); names and contacts are on the results page.
// ------------------------------------------------------------------
import { DurableObject } from 'cloudflare:workers';

const REVIEW_HASH = 'f65ca14d07afaa619d8b39e53baaad1e46be7a1c01363030935d50ca35250fe8';
const RESULTS_HASH = 'b8845149a5fddbe4fb6eb0ebe8f29e087ea74c0a93b0122e5f7ba2284e294ffa';
const API = '/review/hadith/api/';
const STALE = 14 * 24 * 3600 * 1000;       // a set untouched this long can be taken by someone else

const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' },
});
const fail = (status, error) => json({ error }, status);
const sha = async (s) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))]
  .map((b) => b.toString(16).padStart(2, '0')).join('');

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (!url.pathname.startsWith(API)) return new Response('Not found', { status: 404 });
    const op = url.pathname.slice(API.length);
    const hash = await sha(request.headers.get('X-Key') || '');
    const results = op.startsWith('results');
    if (hash !== (results ? RESULTS_HASH : REVIEW_HASH)) return fail(403, 'key');
    let body = {};
    if (request.method === 'POST') {
      const text = await request.text();
      if (text.length > 20000) return fail(413, 'size');
      try { body = JSON.parse(text); } catch (e) { return fail(400, 'json'); }
      if (!body || typeof body !== 'object') return fail(400, 'json');
    } else if (request.method !== 'GET') return fail(405, 'method');
    const review = env.REVIEW.get(env.REVIEW.idFromName('hadith'));
    const out = await review.run(request.method, op, body, request.headers.get('X-Reviewer') || '', request.headers.get('CF-Connecting-IP') || '');
    return json(out.data, out.status || 200);
  },
};

const text = (v, max) => (typeof v === 'string' ? v.replace(/[\u0000-\u0009\u000b-\u001f]/g, ' ').trim().slice(0, max) : '');
const isBook = (v) => typeof v === 'string' && /^[a-z]{2,12}$/.test(v);
const isSet = (v) => typeof v === 'string' && /^[a-z]{2,12}-\d{1,3}$/.test(v);
const western = (s) => s.replace(/[٠-٩]/g, (d) => d.charCodeAt(0) - 0x660).replace(/[۰-۹]/g, (d) => d.charCodeAt(0) - 0x6f0);

// Mobile (last 9 digits, so +966 5…, 00966 5… and 05… are the same person) or email; '' = neither
export function contactKey(raw) {
  const s = western(raw).toLowerCase().replace(/\s/g, '');
  if (/^[^@]+@[^@]+\.[^@]+$/.test(s)) return s;
  const digits = s.replace(/[-().+]/g, '');
  return /^\d{8,15}$/.test(digits) ? digits.slice(-9) : '';
}

export class Review extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec(`
      CREATE TABLE IF NOT EXISTS reviewers (id TEXT PRIMARY KEY, name TEXT, contact TEXT, ckey TEXT UNIQUE, role TEXT, note TEXT DEFAULT '', created INTEGER, seen INTEGER);
      CREATE TABLE IF NOT EXISTS claims (sid TEXT PRIMARY KEY, reviewer TEXT, at INTEGER);
      CREATE TABLE IF NOT EXISTS answers (book TEXT, n INTEGER, reviewer TEXT, sid TEXT, verdict TEXT, kinds TEXT, words TEXT, comment TEXT, folder TEXT, at INTEGER, PRIMARY KEY (book, n, reviewer));
    `);
    this.tries = new Map();
  }

  rows(q, ...a) { return this.sql.exec(q, ...a).toArray(); }

  run(method, op, b, id, ip) {
    if (op === 'join' && method === 'POST') return this.join(b, ip);
    if (op === 'results' && method === 'GET') return this.results();
    if (op === 'results/release' && method === 'POST') { this.sql.exec('DELETE FROM claims WHERE sid = ?', String(b.set)); return this.results(); }
    if (op === 'results/remove' && method === 'POST') {
      for (const t of ['answers', 'claims']) this.sql.exec(`DELETE FROM ${t} WHERE reviewer = ?`, String(b.id));
      this.sql.exec('DELETE FROM reviewers WHERE id = ?', String(b.id));
      return this.results();
    }
    const me = id && this.rows('SELECT * FROM reviewers WHERE id = ?', id)[0];
    if (!me) return { status: 401, data: { error: 'signin' } };
    const now = Date.now();
    this.sql.exec('UPDATE reviewers SET seen = ? WHERE id = ?', now, id);
    if (op === 'state' && method === 'GET') return this.state(me);
    if (method !== 'POST') return { status: 404, data: { error: 'op' } };
    if (op === 'claim') {
      if (!isSet(b.set)) return { status: 400, data: { error: 'set' } };
      const held = this.rows('SELECT * FROM claims WHERE sid = ?', b.set)[0];
      if (b.release) this.sql.exec('DELETE FROM claims WHERE sid = ? AND reviewer = ?', b.set, id);
      else if (held && held.reviewer !== id && now - held.at < STALE) return { status: 409, data: { error: 'taken', ...this.state(me).data } };
      else this.sql.exec('INSERT OR REPLACE INTO claims VALUES (?, ?, ?)', b.set, id, now);
      return this.state(me);
    }
    if (op === 'answer') {
      if (!isBook(b.book) || !isSet(b.set) || !b.set.startsWith(`${b.book}-`) || !Number.isInteger(b.n) || b.n < 1 || b.n > 999999
        || !['', 'ok', 'no'].includes(b.verdict)) return { status: 400, data: { error: 'answer' } };
      const kinds = (Array.isArray(b.kinds) ? b.kinds : []).slice(0, 10).map((k) => text(k, 40));
      const words = (Array.isArray(b.words) ? b.words : []).slice(0, 60)
        .filter((w) => Array.isArray(w) && Number.isInteger(w[0])).map((w) => [w[0], text(w[1], 40)]);
      this.sql.exec('INSERT OR REPLACE INTO answers VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)', b.book, b.n, id, b.set, b.verdict,
        JSON.stringify(kinds), JSON.stringify(words), text(b.comment, 3000), text(b.folder, 60), now);
      this.sql.exec('UPDATE claims SET at = ? WHERE sid = ? AND reviewer = ?', now, b.set, id);
      return { data: { ok: 1 } };
    }
    if (op === 'note') { this.sql.exec('UPDATE reviewers SET note = ? WHERE id = ?', text(b.note, 5000), id); return { data: { ok: 1 } }; }
    return { status: 404, data: { error: 'op' } };
  }

  join(b, ip) {
    const now = Date.now();
    const recent = (this.tries.get(ip) || []).filter((t) => now - t < 3600e3);
    if (recent.length >= 30) return { status: 429, data: { error: 'many' } };
    this.tries.set(ip, [...recent, now]);
    const name = text(b.name, 80), contact = text(b.contact, 120), ckey = contactKey(contact);
    if (name.length < 2) return { status: 400, data: { error: 'name' } };
    if (!ckey) return { status: 400, data: { error: 'contact' } };
    const known = this.rows('SELECT * FROM reviewers WHERE ckey = ?', ckey)[0];
    if (known) return { data: { id: known.id, name: known.name, again: 1 } };
    if (this.rows('SELECT count(*) AS c FROM reviewers')[0].c >= 300) return { status: 429, data: { error: 'many' } };
    const id = crypto.randomUUID();
    this.sql.exec('INSERT INTO reviewers (id, name, contact, ckey, role, created, seen) VALUES (?, ?, ?, ?, ?, ?, ?)', id, name, contact, ckey, text(b.role, 120), now, now);
    return { data: { id, name } };
  }

  // What one reviewer may see: own answers, and what others hold or have reviewed, without names
  state(me) {
    const now = Date.now();
    const own = (r) => (r === me.id ? 1 : 0);
    return { data: {
      name: me.name, note: me.note,
      claims: this.rows('SELECT * FROM claims').map((c) => [c.sid, own(c.reviewer), now - c.at >= STALE ? 1 : 0]),
      done: this.rows("SELECT book, n, max(reviewer = ?) AS own, max(reviewer != ?) AS other FROM answers WHERE verdict != '' GROUP BY book, n", me.id, me.id)
        .map((a) => [a.book, a.n, a.own, a.other]),
      mine: this.rows('SELECT * FROM answers WHERE reviewer = ?', me.id)
        .map((a) => ({ book: a.book, n: a.n, verdict: a.verdict, kinds: JSON.parse(a.kinds), words: JSON.parse(a.words), comment: a.comment })),
    } };
  }

  results() {
    return { data: {
      reviewers: this.rows('SELECT id, name, contact, role, note, created, seen FROM reviewers ORDER BY created'),
      claims: this.rows('SELECT * FROM claims'),
      answers: this.rows('SELECT * FROM answers ORDER BY at DESC').map((a) => ({ ...a, kinds: JSON.parse(a.kinds), words: JSON.parse(a.words) })),
    } };
  }
}
