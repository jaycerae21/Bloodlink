import http from 'node:http'
import crypto from 'node:crypto'

const PORT = 54399

export const TEST_USERS = {
  unconsented: {
    id: '10000000-0000-4000-8000-000000000001',
    email: 'unconsented@test.local',
    password: 'Password123!',
    role: 'donor',
    full_name: 'Nora Newcomer',
    contact_number: '09171110001',
    barangay: 'Alae',
    blood_type: 'O+',
  },
  nocard: {
    id: '10000000-0000-4000-8000-000000000002',
    email: 'nocard@test.local',
    password: 'Password123!',
    role: 'donor',
    full_name: 'Carlos ConsentOnly',
    contact_number: '09171110002',
    barangay: 'Damilag',
    blood_type: 'A+',
  },
  pending: {
    id: '10000000-0000-4000-8000-000000000003',
    email: 'pending@test.local',
    password: 'Password123!',
    role: 'donor',
    full_name: 'Paula Pending',
    contact_number: '09171110003',
    barangay: 'Tankulan',
    blood_type: 'B+',
  },
  approved: {
    id: '10000000-0000-4000-8000-000000000004',
    email: 'approved@test.local',
    password: 'Password123!',
    role: 'donor',
    full_name: 'Juan Dela Cruz',
    contact_number: '09171110004',
    barangay: 'Tankulan',
    blood_type: 'O+',
  },
  rejected: {
    id: '10000000-0000-4000-8000-000000000005',
    email: 'rejected@test.local',
    password: 'Password123!',
    role: 'donor',
    full_name: 'Rosa Rejected',
    contact_number: '09171110005',
    barangay: 'Agusan Canyon',
    blood_type: 'AB-',
  },
  expired: {
    id: '10000000-0000-4000-8000-000000000006',
    email: 'expired@test.local',
    password: 'Password123!',
    role: 'donor',
    full_name: 'Elena Expired',
    contact_number: '09171110006',
    barangay: 'Lingion',
    blood_type: 'A-',
  },
  admin: {
    id: '90000000-0000-4000-8000-000000000009',
    email: 'admin@test.local',
    password: 'Password123!',
    role: 'admin',
    full_name: 'BloodLink Coordinator',
    contact_number: '09179990009',
    barangay: 'Tankulan',
    blood_type: 'Unknown',
  },
}

// 1x1 red pixel PNG valid binary for default seeded card preview
const TINY_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
)

function createJwt(user) {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url')
  const payload = Buffer.from(
    JSON.stringify({
      sub: user.id,
      email: user.email,
      role: 'authenticated',
      aal: 'aal1',
      exp: Math.floor(Date.now() / 1000) + 86400,
    }),
  ).toString('base64url')
  return `${header}.${payload}.e2e-sig`
}

function decodeJwt(authHeader) {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null
  const token = authHeader.slice(7).trim()
  const parts = token.split('.')
  if (parts.length < 2) return null
  try {
    return JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'))
  } catch {
    return null
  }
}

let db = {}
let storage = new Map()
let twilioCalls = []

function resetStore() {
  const now = new Date()
  const iso = (d) => d.toISOString()
  const daysAgo = (n) => iso(new Date(now.getTime() - n * 86400000))

  db = {
    authUsers: Object.values(TEST_USERS).map((u) => ({
      id: u.id,
      email: u.email,
      password: u.password,
      user_metadata: {
        full_name: u.full_name,
        contact_number: u.contact_number,
        barangay: u.barangay,
      },
      app_metadata: { provider: 'email' },
      aud: 'authenticated',
      role: 'authenticated',
      created_at: daysAgo(10),
    })),
    profiles: [
      {
        id: TEST_USERS.unconsented.id,
        email: TEST_USERS.unconsented.email,
        full_name: TEST_USERS.unconsented.full_name,
        contact_number: TEST_USERS.unconsented.contact_number,
        barangay: TEST_USERS.unconsented.barangay,
        blood_type: TEST_USERS.unconsented.blood_type,
        availability: 'Not set',
        role: 'donor',
        consent: false,
        sms_opt_out: false,
        verification_status: 'unverified',
        verification_grace_until: null,
        donor_status: 'active',
        previous_donation_count: 0,
        medical_condition_status: 'prefer_not_to_say',
        medical_condition_details: null,
        created_at: daysAgo(1),
        updated_at: daysAgo(1),
      },
      {
        id: TEST_USERS.nocard.id,
        email: TEST_USERS.nocard.email,
        full_name: TEST_USERS.nocard.full_name,
        contact_number: TEST_USERS.nocard.contact_number,
        barangay: TEST_USERS.nocard.barangay,
        blood_type: TEST_USERS.nocard.blood_type,
        availability: 'Weekends',
        role: 'donor',
        consent: true,
        sms_opt_out: false,
        verification_status: 'unverified',
        verification_grace_until: null,
        donor_status: 'active',
        previous_donation_count: 1,
        medical_condition_status: 'no',
        medical_condition_details: null,
        created_at: daysAgo(2),
        updated_at: daysAgo(2),
      },
      {
        id: TEST_USERS.pending.id,
        email: TEST_USERS.pending.email,
        full_name: TEST_USERS.pending.full_name,
        contact_number: TEST_USERS.pending.contact_number,
        barangay: TEST_USERS.pending.barangay,
        blood_type: TEST_USERS.pending.blood_type,
        availability: 'Any time',
        role: 'donor',
        consent: true,
        sms_opt_out: false,
        verification_status: 'pending',
        verification_grace_until: null,
        donor_status: 'active',
        previous_donation_count: 2,
        medical_condition_status: 'no',
        medical_condition_details: null,
        created_at: daysAgo(5),
        updated_at: daysAgo(5),
      },
      {
        id: TEST_USERS.approved.id,
        email: TEST_USERS.approved.email,
        full_name: TEST_USERS.approved.full_name,
        contact_number: TEST_USERS.approved.contact_number,
        barangay: TEST_USERS.approved.barangay,
        blood_type: TEST_USERS.approved.blood_type,
        availability: 'Weekends',
        role: 'donor',
        consent: true,
        sms_opt_out: false,
        verification_status: 'approved',
        verification_grace_until: null,
        donor_status: 'active',
        previous_donation_count: 4,
        medical_condition_status: 'yes',
        medical_condition_details: 'SECRET_ASTHMA_DISCLOSURE_MUST_NOT_LEAK',
        created_at: daysAgo(9),
        updated_at: daysAgo(3),
      },
      {
        id: TEST_USERS.rejected.id,
        email: TEST_USERS.rejected.email,
        full_name: TEST_USERS.rejected.full_name,
        contact_number: TEST_USERS.rejected.contact_number,
        barangay: TEST_USERS.rejected.barangay,
        blood_type: TEST_USERS.rejected.blood_type,
        availability: 'Weekdays',
        role: 'donor',
        consent: true,
        sms_opt_out: false,
        verification_status: 'rejected',
        verification_grace_until: null,
        donor_status: 'active',
        previous_donation_count: 1,
        medical_condition_status: 'no',
        medical_condition_details: null,
        created_at: daysAgo(7),
        updated_at: daysAgo(4),
      },
      {
        id: TEST_USERS.expired.id,
        email: TEST_USERS.expired.email,
        full_name: TEST_USERS.expired.full_name,
        contact_number: TEST_USERS.expired.contact_number,
        barangay: TEST_USERS.expired.barangay,
        blood_type: TEST_USERS.expired.blood_type,
        availability: 'Weekends',
        role: 'donor',
        consent: true,
        sms_opt_out: false,
        verification_status: 'approved',
        verification_grace_until: null,
        donor_status: 'active',
        previous_donation_count: 3,
        medical_condition_status: 'no',
        medical_condition_details: null,
        created_at: daysAgo(8),
        updated_at: daysAgo(8),
      },
      {
        id: TEST_USERS.admin.id,
        email: TEST_USERS.admin.email,
        full_name: TEST_USERS.admin.full_name,
        contact_number: TEST_USERS.admin.contact_number,
        barangay: TEST_USERS.admin.barangay,
        blood_type: 'Unknown',
        availability: 'Any time',
        role: 'admin',
        consent: true,
        sms_opt_out: false,
        verification_status: 'approved',
        verification_grace_until: null,
        donor_status: 'active',
        previous_donation_count: 0,
        medical_condition_status: 'no',
        medical_condition_details: null,
        created_at: daysAgo(10),
        updated_at: daysAgo(10),
      },
    ],
    consent_records: [
      TEST_USERS.nocard.id,
      TEST_USERS.pending.id,
      TEST_USERS.approved.id,
      TEST_USERS.rejected.id,
      TEST_USERS.expired.id,
      TEST_USERS.admin.id,
    ].map((uid) => ({
      id: crypto.randomUUID(),
      user_id: uid,
      policy_version: '2026-01',
      accepted_at: daysAgo(6),
    })),
    donor_cards: [
      {
        id: '20000000-0000-4000-8000-000000000003',
        donor_id: TEST_USERS.pending.id,
        storage_path: `${TEST_USERS.pending.id}/seed-pending.png`,
        status: 'pending',
        card_number: 'PRC-PEN-003',
        issued_date: '2026-06-01',
        expires_on: null,
        verified_until: null,
        rejection_reason: null,
        reviewed_by: null,
        reviewed_at: null,
        superseded_at: null,
        created_at: daysAgo(4),
        updated_at: daysAgo(4),
      },
      {
        id: '20000000-0000-4000-8000-000000000004',
        donor_id: TEST_USERS.approved.id,
        storage_path: `${TEST_USERS.approved.id}/seed-approved.png`,
        status: 'approved',
        card_number: 'PRC-APP-004',
        issued_date: '2026-01-10',
        expires_on: '2027-12-31',
        verified_until: '2027-12-31',
        rejection_reason: null,
        reviewed_by: TEST_USERS.admin.id,
        reviewed_at: daysAgo(8),
        superseded_at: null,
        created_at: daysAgo(8),
        updated_at: daysAgo(8),
      },
      {
        id: '20000000-0000-4000-8000-000000000005',
        donor_id: TEST_USERS.rejected.id,
        storage_path: `${TEST_USERS.rejected.id}/seed-rejected.png`,
        status: 'rejected',
        card_number: 'PRC-REJ-005',
        issued_date: '2026-02-01',
        expires_on: null,
        verified_until: null,
        rejection_reason: 'Photo is blurry or unreadable',
        reviewed_by: TEST_USERS.admin.id,
        reviewed_at: daysAgo(3),
        superseded_at: null,
        created_at: daysAgo(6),
        updated_at: daysAgo(3),
      },
      {
        id: '20000000-0000-4000-8000-000000000006',
        donor_id: TEST_USERS.expired.id,
        storage_path: `${TEST_USERS.expired.id}/seed-expired.png`,
        status: 'approved',
        card_number: 'PRC-EXP-006',
        issued_date: '2024-01-01',
        expires_on: '2025-01-01',
        verified_until: '2025-01-01',
        rejection_reason: null,
        reviewed_by: TEST_USERS.admin.id,
        reviewed_at: daysAgo(8),
        superseded_at: null,
        created_at: daysAgo(8),
        updated_at: daysAgo(8),
      },
    ],
    blood_requests: [
      {
        id: '30000000-0000-4000-8000-000000000001',
        requester_id: TEST_USERS.approved.id,
        requester_name: TEST_USERS.approved.full_name,
        requester_email: TEST_USERS.approved.email,
        patient_name: 'Maria Santos',
        blood_type: 'O+',
        units_needed: 2,
        urgency: 'urgent',
        barangay: 'Tankulan',
        hospital: 'Bukidnon Provincial Hospital – Manolo Fortich',
        reason: 'Surgical prep',
        status: 'pending',
        created_at: daysAgo(2),
        updated_at: daysAgo(2),
      },
      {
        id: '30000000-0000-4000-8000-000000000002',
        requester_id: TEST_USERS.expired.id,
        requester_name: TEST_USERS.expired.full_name,
        requester_email: TEST_USERS.expired.email,
        patient_name: 'Pedro Reyes',
        blood_type: 'A-',
        units_needed: 1,
        urgency: 'normal',
        barangay: 'Lingion',
        hospital: 'Phillips Memorial Hospital',
        reason: null,
        status: 'pending',
        created_at: daysAgo(3),
        updated_at: daysAgo(3),
      },
    ],
    data_requests: [],
    sms_logs: [],
    admin_audit_log: [],
    blood_inventory: [],
    blood_assignments: [],
  }

  storage = new Map()
  for (const card of db.donor_cards) {
    storage.set(`donor-cards/${card.storage_path}`, {
      buffer: TINY_PNG,
      contentType: 'image/png',
    })
  }
  twilioCalls = []
}

resetStore()

async function readBody(req) {
  const chunks = []
  for await (const chunk of req) chunks.push(chunk)
  return Buffer.concat(chunks)
}

function sendJson(res, status, data, extraHeaders = {}) {
  const body = data === null ? '' : JSON.stringify(data)
  res.writeHead(status, {
    'Content-Type': 'application/json',
    ...extraHeaders,
  })
  res.end(body)
}

function getCallerProfile(req) {
  const claims = decodeJwt(req.headers.authorization)
  if (!claims?.sub) return null
  return db.profiles.find((p) => p.id === claims.sub) || null
}

function getTableRows(table, caller) {
  if (table === 'donor_card_status_summary') {
    const active = db.donor_cards
      .filter((c) => c.superseded_at === null)
      .map((c) => ({
        donor_id: c.donor_id,
        status: c.status,
        issued_date: c.issued_date,
        expires_on: c.expires_on,
        updated_at: c.updated_at,
        verified_until: c.verified_until,
      }))
    if (caller?.role === 'admin') return active
    return caller ? active.filter((c) => c.donor_id === caller.id) : []
  }

  const raw = db[table]
  if (!raw) return []
  if (!caller) return []
  if (caller.role === 'admin') return raw

  if (table === 'profiles') return raw.filter((r) => r.id === caller.id)
  if (table === 'donor_cards') return raw.filter((r) => r.donor_id === caller.id)
  if (table === 'blood_requests') return raw.filter((r) => r.requester_id === caller.id)
  if (table === 'consent_records' || table === 'data_requests') {
    return raw.filter((r) => r.user_id === caller.id)
  }
  return []
}

function matchCondition(rowVal, expr) {
  if (expr === 'is.null') return rowVal === null || rowVal === undefined
  if (expr === 'not.is.null') return rowVal !== null && rowVal !== undefined
  if (expr === 'is.true') return rowVal === true
  if (expr === 'is.false') return rowVal === false
  if (expr.startsWith('eq.')) {
    const target = expr.slice(3)
    if (typeof rowVal === 'boolean') return String(rowVal) === target
    return String(rowVal ?? '') === target
  }
  if (expr.startsWith('neq.')) return String(rowVal ?? '') !== expr.slice(4)
  if (expr.startsWith('gte.')) return String(rowVal ?? '') >= expr.slice(4)
  if (expr.startsWith('lte.')) return String(rowVal ?? '') <= expr.slice(4)
  if (expr.startsWith('in.(') && expr.endsWith(')')) {
    const inside = expr.slice(4, -1)
    const parts = inside.split(',').map((s) => s.replace(/^"|"$/g, '').trim())
    return parts.includes(String(rowVal ?? ''))
  }
  if (expr.startsWith('ilike.')) {
    const raw = expr.slice(6)
    const escaped = raw
      .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      .replace(/\\%/g, '__PCT__')
      .replace(/\\_/g, '__USC__')
      .replace(/%/g, '.*')
      .replace(/_/g, '.')
      .replace(/__PCT__/g, '%')
      .replace(/__USC__/g, '_')
    const re = new RegExp(`^${escaped}$`, 'i')
    return re.test(String(rowVal ?? ''))
  }
  return true
}

function filterAndProject(rows, searchParams) {
  let result = [...rows]

  for (const [key, val] of searchParams.entries()) {
    if (['select', 'order', 'limit', 'on_conflict'].includes(key)) continue
    if (key === 'or' && val.startsWith('(') && val.endsWith(')')) {
      const clauses = val.slice(1, -1).split(',')
      result = result.filter((row) =>
        clauses.some((clause) => {
          const dotIdx = clause.indexOf('.')
          if (dotIdx === -1) return true
          const col = clause.slice(0, dotIdx)
          const cond = clause.slice(dotIdx + 1)
          return matchCondition(row[col], cond)
        }),
      )
      continue
    }
    result = result.filter((row) => matchCondition(row[key], val))
  }

  const orderParam = searchParams.get('order')
  if (orderParam) {
    const [col, dirRaw] = orderParam.split('.')
    const asc = dirRaw !== 'desc'
    result.sort((a, b) => {
      const av = a[col] ?? ''
      const bv = b[col] ?? ''
      if (av === bv) return 0
      return asc ? (av > bv ? 1 : -1) : av < bv ? 1 : -1
    })
  }

  const totalCount = result.length
  const limitParam = searchParams.get('limit')
  if (limitParam) {
    const lim = Number.parseInt(limitParam, 10)
    if (Number.isFinite(lim)) result = result.slice(0, lim)
  }

  const selectParam = searchParams.get('select')
  if (selectParam && selectParam !== '*') {
    const cols = selectParam.split(',').map((c) => c.trim()).filter(Boolean)
    result = result.map((row) => {
      const proj = {}
      for (const c of cols) proj[c] = row[c] ?? null
      return proj
    })
  }

  return { rows: result, totalCount }
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://127.0.0.1:${PORT}`)
  const method = req.method || 'GET'

  // E2E Test Control Endpoints
  if (url.pathname === '/__e2e/health') {
    return sendJson(res, 200, { ok: true })
  }
  if (url.pathname === '/__e2e/reset' && method === 'POST') {
    resetStore()
    return sendJson(res, 200, { ok: true })
  }
  if (url.pathname === '/__e2e/twilio-calls') {
    return sendJson(res, 200, { calls: twilioCalls })
  }

  // Mock Twilio REST Endpoint (legacy contract + health check)
  if (url.pathname.includes('/Messages.json') && method === 'POST') {
    const raw = (await readBody(req)).toString('utf8')
    const params = new URLSearchParams(raw)
    const entry = {
      provider: 'twilio',
      to: params.get('To'),
      from: params.get('From'),
      body: params.get('Body'),
      at: new Date().toISOString(),
    }
    twilioCalls.push(entry)
    return sendJson(res, 201, { sid: `SM${crypto.randomUUID().slice(0, 12)}`, status: 'queued' })
  }
  if (/^\/2010-04-01\/Accounts\/[^/]+\.json$/.test(url.pathname) && method === 'GET') {
    return sendJson(res, 200, { type: 'Full', status: 'active' })
  }

  // Mock TextBee REST Endpoints
  if (url.pathname === '/api/v1/gateway/send-sms' && method === 'POST') {
    const payload = JSON.parse((await readBody(req)).toString('utf8') || '{}')
    const recipients = Array.isArray(payload.recipients) ? payload.recipients : []
    for (const recipient of recipients) {
      twilioCalls.push({
        provider: 'textbee',
        to: recipient,
        deviceId: payload.deviceId || 'e2e-android-1',
        body: payload.message || '',
        at: new Date().toISOString(),
      })
    }
    return sendJson(res, 201, {
      data: { smsBatchId: `tb_${crypto.randomUUID().slice(0, 10)}` },
    })
  }
  if (url.pathname === '/api/v1/gateway/devices' && method === 'GET') {
    return sendJson(res, 200, {
      data: [
        {
          _id: 'e2e-android-1',
          model: 'Samsung Galaxy A15 (Mock)',
          enabled: true,
          isOnline: true,
          lastHeartbeat: new Date().toISOString(),
        },
      ],
    })
  }

  // Supabase Auth Endpoints
  if (url.pathname === '/auth/v1/signup' && method === 'POST') {
    const payload = JSON.parse((await readBody(req)).toString('utf8') || '{}')
    const email = String(payload.email || '').trim().toLowerCase()
    if (!email || db.authUsers.some((u) => u.email.toLowerCase() === email)) {
      return sendJson(res, 400, { error: 'user_already_exists', message: 'User already registered' })
    }
    const id = crypto.randomUUID()
    const meta = payload.data || {}
    const authUser = {
      id,
      email,
      password: payload.password,
      user_metadata: {
        full_name: meta.full_name || '',
        contact_number: meta.contact_number || '',
        barangay: meta.barangay || '',
      },
      app_metadata: { provider: 'email' },
      aud: 'authenticated',
      role: 'authenticated',
      created_at: new Date().toISOString(),
    }
    db.authUsers.push(authUser)
    // Simulate handle_new_user(): ALWAYS creates donor profile regardless of client metadata
    db.profiles.push({
      id,
      email,
      full_name: meta.full_name || null,
      contact_number: meta.contact_number || null,
      barangay: meta.barangay || null,
      blood_type: 'Unknown',
      availability: 'Not set',
      role: 'donor',
      consent: false,
      sms_opt_out: false,
      verification_status: 'unverified',
      verification_grace_until: null,
      donor_status: 'active',
      previous_donation_count: 0,
      medical_condition_status: 'prefer_not_to_say',
      medical_condition_details: null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    const accessToken = createJwt(authUser)
    return sendJson(res, 200, {
      access_token: accessToken,
      token_type: 'bearer',
      expires_in: 3600,
      refresh_token: `ref-${id}`,
      user: authUser,
    })
  }

  if (url.pathname === '/auth/v1/token' && method === 'POST') {
    const grantType = url.searchParams.get('grant_type')
    const payload = JSON.parse((await readBody(req)).toString('utf8') || '{}')
    let user = null
    if (grantType === 'password') {
      user = db.authUsers.find(
        (u) => u.email.toLowerCase() === String(payload.email || '').toLowerCase() && u.password === payload.password,
      )
    } else if (grantType === 'refresh_token') {
      const uid = String(payload.refresh_token || '').replace(/^ref-/, '')
      user = db.authUsers.find((u) => u.id === uid)
    }
    if (!user) {
      return sendJson(res, 400, { error: 'invalid_grant', error_description: 'Invalid login credentials' })
    }
    return sendJson(res, 200, {
      access_token: createJwt(user),
      token_type: 'bearer',
      expires_in: 3600,
      refresh_token: `ref-${user.id}`,
      user,
    })
  }

  if (url.pathname === '/auth/v1/user' && method === 'GET') {
    const claims = decodeJwt(req.headers.authorization)
    const user = claims?.sub ? db.authUsers.find((u) => u.id === claims.sub) : null
    if (!user) return sendJson(res, 401, { message: 'Invalid JWT' })
    return sendJson(res, 200, user)
  }

  if (url.pathname === '/auth/v1/logout' && method === 'POST') {
    res.writeHead(204)
    return res.end()
  }

  if (url.pathname === '/auth/v1/factors' && method === 'GET') {
    return sendJson(res, 200, { all: [], totp: [] })
  }

  // PostgREST RPC Endpoint
  if (url.pathname === '/rest/v1/rpc/review_donor_card' && method === 'POST') {
    const caller = getCallerProfile(req)
    if (!caller || caller.role !== 'admin') {
      return sendJson(res, 403, { code: '42501', message: 'Only administrators can review donor cards' })
    }
    const args = JSON.parse((await readBody(req)).toString('utf8') || '{}')
    const card = db.donor_cards.find(
      (c) => c.id === args.p_card_id && c.donor_id === args.p_donor_id && c.superseded_at === null,
    )
    if (!card) return sendJson(res, 404, { code: 'P0002', message: 'Active donor card not found' })
    if (args.p_decision === 'rejected' && (!args.p_rejection_reason || String(args.p_rejection_reason).trim().length < 3)) {
      return sendJson(res, 400, { code: '22023', message: 'Rejection reason required' })
    }
    const oldStatus = card.status
    const nowIso = new Date().toISOString()
    const defaultUntil = new Date(Date.now() + 365 * 86400000).toISOString().slice(0, 10)
    const effectiveExpires = args.p_update_card_meta ? args.p_expires_on || null : card.expires_on
    card.status = args.p_decision
    card.card_number = args.p_update_card_meta ? args.p_card_number || null : card.card_number
    card.expires_on = effectiveExpires
    card.verified_until = args.p_decision === 'approved' ? effectiveExpires || defaultUntil : null
    card.rejection_reason = args.p_decision === 'rejected' ? args.p_rejection_reason : null
    card.reviewed_by = caller.id
    card.reviewed_at = nowIso
    card.updated_at = nowIso

    const prof = db.profiles.find((p) => p.id === args.p_donor_id)
    if (prof) {
      prof.verification_status = args.p_decision
      prof.verification_grace_until = null
      prof.updated_at = nowIso
    }

    db.admin_audit_log.push({
      id: crypto.randomUUID(),
      admin_id: caller.id,
      action: args.p_decision === 'approved' ? 'approve_donor_card' : 'reject_donor_card',
      target_type: 'donor_card',
      target_id: card.id,
      old_status: oldStatus,
      new_status: args.p_decision,
      created_at: nowIso,
    })

    return sendJson(res, 200, {
      card_id: card.id,
      donor_id: card.donor_id,
      status: card.status,
      verified_until: card.verified_until,
      expires_on: card.expires_on,
    })
  }

  // PostgREST Table Endpoints
  if (url.pathname.startsWith('/rest/v1/')) {
    const table = url.pathname.slice('/rest/v1/'.length)
    const caller = getCallerProfile(req)
    const accept = req.headers.accept || ''
    const prefer = req.headers.prefer || ''

    if (!caller) {
      return sendJson(res, 401, { code: '42501', message: 'JWT required' })
    }

    if (method === 'GET' || method === 'HEAD') {
      const visibleRows = getTableRows(table, caller)
      const { rows, totalCount } = filterAndProject(visibleRows, url.searchParams)
      const headers = prefer.includes('count=exact')
        ? { 'Content-Range': `0-${Math.max(0, rows.length - 1)}/${totalCount}` }
        : {}

      if (method === 'HEAD') {
        res.writeHead(200, headers)
        return res.end()
      }

      if (accept.includes('application/vnd.pgrst.object+json')) {
        if (rows.length !== 1) {
          return sendJson(res, 406, { code: 'PGRST116', message: 'Cannot coerce the result to a single JSON object' })
        }
        return sendJson(res, 200, rows[0], headers)
      }

      return sendJson(res, 200, rows, headers)
    }

    const bodyRaw = (await readBody(req)).toString('utf8')
    const bodyObj = bodyRaw ? JSON.parse(bodyRaw) : {}
    const items = Array.isArray(bodyObj) ? bodyObj : [bodyObj]

    if (method === 'POST') {
      const nowIso = new Date().toISOString()
      const inserted = []

      for (const item of items) {
        if (table === 'consent_records') {
          if (item.user_id !== caller.id && caller.role !== 'admin') {
            return sendJson(res, 403, { code: '42501', message: 'RLS violation' })
          }
          const dup = db.consent_records.find(
            (r) => r.user_id === item.user_id && r.policy_version === item.policy_version,
          )
          if (!dup) {
            const rec = { id: crypto.randomUUID(), accepted_at: nowIso, ...item }
            db.consent_records.push(rec)
            const prof = db.profiles.find((p) => p.id === item.user_id)
            if (prof) prof.consent = true
            inserted.push(rec)
          } else {
            inserted.push(dup)
          }
        } else if (table === 'donor_cards') {
          if (caller.role !== 'admin' && item.donor_id !== caller.id) {
            return sendJson(res, 403, { code: '42501', message: 'Cannot upload for another donor' })
          }
          // Supersede prior active card
          for (const existing of db.donor_cards) {
            if (existing.donor_id === item.donor_id && existing.superseded_at === null) {
              existing.superseded_at = nowIso
              existing.updated_at = nowIso
            }
          }
          const rec = {
            id: crypto.randomUUID(),
            donor_id: item.donor_id,
            storage_path: item.storage_path,
            status: 'pending',
            card_number: item.card_number ?? null,
            issued_date: item.issued_date ?? null,
            expires_on: item.expires_on ?? null,
            verified_until: null,
            rejection_reason: null,
            reviewed_by: null,
            reviewed_at: null,
            superseded_at: null,
            created_at: nowIso,
            updated_at: nowIso,
          }
          db.donor_cards.push(rec)
          const prof = db.profiles.find((p) => p.id === item.donor_id)
          if (prof) {
            prof.verification_status = 'pending'
            prof.verification_grace_until = null
          }
          inserted.push(rec)
        } else if (table === 'blood_requests') {
          if (caller.role !== 'admin' && item.requester_id !== caller.id) {
            return sendJson(res, 403, { code: '42501', message: 'RLS violation' })
          }
          const openCount = db.blood_requests.filter(
            (r) => r.requester_id === item.requester_id && r.status === 'pending',
          ).length
          if (openCount >= 3) {
            return sendJson(res, 400, { code: 'P0001', message: 'Maximum of 3 open pending blood requests allowed per donor' })
          }
          const rec = {
            id: crypto.randomUUID(),
            ...item,
            status: 'pending',
            created_at: nowIso,
            updated_at: nowIso,
          }
          db.blood_requests.unshift(rec)
          inserted.push(rec)
        } else {
          if ((table === 'sms_logs' || table === 'admin_audit_log') && caller.role !== 'admin') {
            return sendJson(res, 403, { code: '42501', message: 'Admin required' })
          }
          const rec = { id: crypto.randomUUID(), created_at: nowIso, ...item }
          db[table].push(rec)
          inserted.push(rec)
        }
      }

      if (accept.includes('application/vnd.pgrst.object+json')) {
        return sendJson(res, 201, inserted[0])
      }
      return sendJson(res, 201, prefer.includes('return=representation') ? inserted : [])
    }

    if (method === 'PATCH') {
      const visibleRows = getTableRows(table, caller)
      const { rows } = filterAndProject(visibleRows, url.searchParams)
      if (table === 'profiles' && caller.role !== 'admin') {
        if ('role' in bodyObj || 'verification_status' in bodyObj || 'verification_grace_until' in bodyObj || 'donor_status' in bodyObj || 'consent' in bodyObj) {
          return sendJson(res, 403, { code: '42501', message: 'Insufficient privilege' })
        }
      }
      const nowIso = new Date().toISOString()
      for (const target of rows) {
        const ref = db[table].find((r) => r.id === target.id)
        if (ref) Object.assign(ref, bodyObj, { updated_at: nowIso })
      }
      return sendJson(res, 200, prefer.includes('return=representation') ? rows : [])
    }

    if (method === 'DELETE') {
      const visibleRows = getTableRows(table, caller)
      const { rows } = filterAndProject(visibleRows, url.searchParams)
      const removeIds = new Set(rows.map((r) => r.id))
      const removed = db[table].filter((r) => removeIds.has(r.id))
      db[table] = db[table].filter((r) => !removeIds.has(r.id))

      if (table === 'donor_cards') {
        for (const r of removed) {
          const hasActive = db.donor_cards.some((c) => c.donor_id === r.donor_id && c.superseded_at === null)
          if (!hasActive) {
            const prof = db.profiles.find((p) => p.id === r.donor_id)
            if (prof) {
              prof.verification_status = 'unverified'
              prof.verification_grace_until = null
            }
          }
        }
      }
      return sendJson(res, 200, [])
    }
  }

  // Storage Endpoints
  if (url.pathname.startsWith('/storage/v1/object/sign/')) {
    if (method === 'POST') {
      const caller = getCallerProfile(req)
      if (!caller) return sendJson(res, 401, { message: 'Unauthorized' })
      const objectFull = url.pathname.slice('/storage/v1/object/sign/'.length)
      const folderOwner = objectFull.split('/')[1]
      if (caller.role !== 'admin' && folderOwner !== caller.id) {
        return sendJson(res, 403, { message: 'Access denied' })
      }
      return sendJson(res, 200, {
        signedURL: `/object/sign/${objectFull}?token=e2e-signed`,
      })
    }
    if (method === 'GET') {
      const objectFull = url.pathname.slice('/storage/v1/object/sign/'.length)
      const item = storage.get(objectFull)
      if (!item) {
        res.writeHead(404)
        return res.end('Not found')
      }
      res.writeHead(200, { 'Content-Type': item.contentType, 'Cache-Control': 'no-store' })
      return res.end(item.buffer)
    }
  }

  if (url.pathname.startsWith('/storage/v1/object/')) {
    const caller = getCallerProfile(req)
    if (!caller) return sendJson(res, 401, { message: 'Unauthorized' })

    if (method === 'DELETE') {
      const bucket = url.pathname.slice('/storage/v1/object/'.length)
      const body = JSON.parse((await readBody(req)).toString('utf8') || '{}')
      const prefixes = body.prefixes || []
      for (const prefix of prefixes) {
        const folderOwner = String(prefix).split('/')[0]
        if (caller.role === 'admin' || folderOwner === caller.id) {
          storage.delete(`${bucket}/${prefix}`)
        }
      }
      return sendJson(res, 200, [])
    }

    if (method === 'POST' || method === 'PUT') {
      const objectFull = url.pathname.slice('/storage/v1/object/'.length)
      const folderOwner = objectFull.split('/')[1]
      if (caller.role !== 'admin' && folderOwner !== caller.id) {
        return sendJson(res, 403, { message: 'Storage RLS violation' })
      }
      const buf = await readBody(req)
      storage.set(objectFull, {
        buffer: buf,
        contentType: req.headers['content-type'] || 'application/octet-stream',
      })
      return sendJson(res, 200, { Key: objectFull, Id: crypto.randomUUID() })
    }
  }

  sendJson(res, 404, { error: `Unhandled mock route: ${method} ${url.pathname}` })
})

server.listen(PORT, '127.0.0.1', () => {
  console.log(`[mock-supabase] listening on http://127.0.0.1:${PORT}`)
})
