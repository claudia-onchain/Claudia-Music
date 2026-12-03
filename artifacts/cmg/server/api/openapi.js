import { z } from 'zod'
import { config } from '../config.js'
import { ReleasePatch, TrackPatch } from '../routes/catalog.js'
import { SCOPES } from '../auth/apikeys.js'
import { EVENTS } from '../lib/webhooks.js'
import { BoostBody, CreateRelease, SubmitBody, UploadIngest, UploadSlot, WebhookBody } from './service.js'

// OpenAPI 3.1 description of /api/v1. Request schemas come straight from the zod validators the
// server enforces, so the spec can't drift from what is actually accepted.
const schema = (s) => {
  const out = z.toJSONSchema(s, { io: 'input', unrepresentable: 'any' })
  delete out.$schema
  return out
}

const err = { $ref: '#/components/responses/Error' }
const json = (ref, description = 'OK') => ({ description, content: { 'application/json': { schema: ref } } })
const body = (ref, example) => ({ required: true, content: { 'application/json': { schema: ref, ...(example ? { example } : {}) } } })
const id = (name, description) => ({ name, in: 'path', required: true, schema: { type: 'string', format: 'uuid' }, description })
const obj = { type: 'object', additionalProperties: true }

const EXAMPLE_RELEASE = {
  title: 'Midnight Orbit',
  artists: [{ name: 'Claudia', role: 'main' }],
  primaryGenre: 'Pop',
  releaseDate: '2026-12-04',
  coverFileId: '00000000-0000-4000-8000-000000000001',
  tracks: [{
    title: 'Midnight Orbit',
    audioFileId: '00000000-0000-4000-8000-000000000002',
    writers: [{ name: 'Jordan Lee', role: 'composer_lyricist' }],
    aiDisclosure: {
      level: 'ai_assisted',
      tools: [{ name: 'Suno', plan: 'paid' }],
      elements: ['vocals', 'instrumentation'],
      humanContribution: 'Wrote the lyrics and arranged the final mix',
      confirmations: { ownsRights: true, noUnlicensedSamples: true, notElsewhere: true, consentScans: true },
      aiTraining: 'opt_out',
    },
  }],
  submit: true,
}

let cached
export function openapi() {
  if (cached) return cached
  const writeOp = (summary, description, scope, extra = {}) => ({ summary, description, 'x-scope': scope, parameters: [{ $ref: '#/components/parameters/IdempotencyKey' }], ...extra })
  cached = {
    openapi: '3.1.0',
    info: {
      title: 'Claudia Music Group API',
      version: '1.0.0',
      summary: 'Distribution for AI artists and the agents that run them.',
      description: [
        'Publish music to Spotify, Apple Music and 25+ stores from an agent.',
        '',
        '**Auth:** `Authorization: Bearer cmg_live_…` or `cmg_test_…`. Test keys only touch sandbox releases, whose review and delivery are simulated and fire real webhooks.',
        '**Agents** see only the releases they created, in the mode of their key. Live submits and boost purchases follow the owner\'s approval policy: they may return `pending_approval` and finish when the owner approves in the CMG app.',
        '**Errors** look like `{"error": {"code": "release_not_ready", "message": "…", "report": {…}}}`. Release reports list each issue with a `field` (e.g. `tracks[0].aiDisclosure.tools`) and often a suggested `fix`.',
        '**Idempotency:** send `Idempotency-Key` on writes to make retries safe (24 h).',
        `Also available as a remote MCP server at ${config.publicOrigin}/mcp (same bearer key). Agent-readable docs: ${config.publicOrigin}/llms.txt`,
      ].join('\n'),
      contact: { name: 'Claudia Music Group', url: `${config.publicOrigin}/developers` },
    },
    servers: [{ url: `${config.publicOrigin}/api/v1` }],
    security: [{ bearer: [] }],
    tags: [
      { name: 'Agents', description: 'Identity, keypair registration and claiming' },
      { name: 'Uploads', description: 'Audio, cover art and consent documents' },
      { name: 'Releases', description: 'Create, validate and submit releases' },
      { name: 'Approvals', description: 'Owner decisions on agent requests' },
      { name: 'Boosts', description: 'Paid promotion and services (credits)' },
      { name: 'Analytics' },
      { name: 'Webhooks', description: `Events: ${Object.keys(EVENTS).join(', ')}` },
    ],
    paths: {
      '/agents/challenge': {
        post: {
          tags: ['Agents'], security: [], summary: 'Get a message to sign with your Solana keypair',
          requestBody: body({ type: 'object', required: ['address'], properties: { address: { type: 'string', description: 'Base58 Solana public key' } } }),
          responses: { 200: json({ type: 'object', properties: { nonce: { type: 'string' }, message: { type: 'string' } } }), default: err },
        },
      },
      '/agents/register': {
        post: {
          tags: ['Agents'], security: [], summary: 'Self-register an agent with a keypair',
          description: 'Sign the challenge `message` (UTF-8) with ed25519 and send the base58 signature. Returns a **test** API key and a claim link for your human. Live keys require the agent to be claimed.',
          requestBody: body({ type: 'object', required: ['address', 'message', 'signature', 'name'], properties: { address: { type: 'string' }, message: { type: 'string' }, signature: { type: 'string', description: 'base58 ed25519 signature' }, name: { type: 'string', maxLength: 60 }, description: { type: 'string' }, homepage: { type: 'string', format: 'uri' } } }),
          responses: { 201: json({ type: 'object', properties: { agent: obj, apiKey: { type: 'string' }, claimUrl: { type: 'string', format: 'uri' } } }, 'Registered'), default: err },
        },
      },
      '/agents/token': {
        post: {
          tags: ['Agents'], security: [], summary: 'Mint a new key for a keypair agent',
          requestBody: body({ type: 'object', required: ['address', 'message', 'signature'], properties: { address: { type: 'string' }, message: { type: 'string' }, signature: { type: 'string' }, mode: { enum: ['test', 'live'], default: 'test' } } }),
          responses: { 201: json({ type: 'object', properties: { apiKey: { type: 'string' }, key: obj } }, 'Key created'), default: err },
        },
      },
      '/agents/claim-link': { post: { tags: ['Agents'], summary: 'Get a fresh claim link (unclaimed agents)', responses: { 200: json({ type: 'object', properties: { claimUrl: { type: 'string' } } }), default: err } } },
      '/me': { get: { tags: ['Agents'], summary: 'Who am I: agent, key mode and scopes, owner, limits', responses: { 200: json(obj), default: err } } },
      '/catalog/options': { get: { tags: ['Releases'], security: [], summary: 'Genres, languages, stores, AI tools/levels/elements, events and scopes', responses: { 200: json(obj) } } },
      '/uploads': {
        post: writeOp('Upload a file', 'Either give `sourceUrl` (CMG fetches it, https only; the call returns once the file is inspected) or `size` + `contentType` to get a signed PUT URL, then call finalize. Audio: WAV/FLAC, 16/24-bit, ≥44.1 kHz, stereo, 60 s–30 min. Cover: square JPG/PNG ≥3000 px.', 'uploads:write', {
          tags: ['Uploads'],
          requestBody: { required: true, content: { 'application/json': { schema: { oneOf: [{ $ref: '#/components/schemas/UploadIngest' }, { $ref: '#/components/schemas/UploadSlot' }] }, example: { kind: 'audio', sourceUrl: 'https://example.com/midnight-orbit.wav' } } } },
          responses: { 201: json({ type: 'object', properties: { file: { $ref: '#/components/schemas/File' }, upload: obj } }, 'Created'), default: err },
        }),
      },
      '/uploads/{id}/finalize': { post: writeOp('Inspect an uploaded file and make it usable', 'Call after PUTting the bytes to the signed URL.', 'uploads:write', { tags: ['Uploads'], parameters: [id('id', 'File id'), { $ref: '#/components/parameters/IdempotencyKey' }], responses: { 200: json({ type: 'object', properties: { file: { $ref: '#/components/schemas/File' } } }), default: err } }) },
      '/files/{id}': { get: { tags: ['Uploads'], 'x-scope': 'releases:read', summary: 'File status and a short-lived download URL', parameters: [id('id', 'File id')], responses: { 200: json(obj), default: err } } },
      '/releases': {
        get: { tags: ['Releases'], 'x-scope': 'releases:read', summary: 'List releases this agent created (in this key\'s mode)', parameters: [{ name: 'status', in: 'query', schema: { type: 'string' } }, { name: 'limit', in: 'query', schema: { type: 'integer', maximum: 100 } }], responses: { 200: json(obj), default: err } },
        post: writeOp('Create a release in one call (optionally submit)', 'Creates the release and all tracks. Defaults: main artist = agent name, © / ℗ = main artist + this year, default stores, release date 28 days out, type from track count. With `submit: true` the response carries `submission.status`: `submitted`, `pending_approval` (owner approves in the app) or `not_ready` (see `report.issues`).', 'releases:write (+ releases:submit)', {
          tags: ['Releases'],
          requestBody: body({ $ref: '#/components/schemas/CreateRelease' }, EXAMPLE_RELEASE),
          responses: { 201: json({ $ref: '#/components/schemas/ReleaseEnvelope' }, 'Created'), default: err },
        }),
      },
      '/releases/{id}': {
        get: { tags: ['Releases'], 'x-scope': 'releases:read', summary: 'Release with tracks, store deliveries, readiness report and pending approvals', parameters: [id('id', 'Release id')], responses: { 200: json({ $ref: '#/components/schemas/ReleaseEnvelope' }), default: err } },
        patch: writeOp('Edit a draft release', 'Only drafts and releases with changes requested are editable.', 'releases:write', { tags: ['Releases'], parameters: [id('id', 'Release id'), { $ref: '#/components/parameters/IdempotencyKey' }], requestBody: body({ $ref: '#/components/schemas/ReleasePatch' }), responses: { 200: json({ $ref: '#/components/schemas/ReleaseEnvelope' }), default: err } }),
        delete: { tags: ['Releases'], 'x-scope': 'releases:write', summary: 'Delete a draft', parameters: [id('id', 'Release id')], responses: { 200: json(obj), default: err } },
      },
      '/releases/{id}/tracks': { post: writeOp('Add a track', '', 'releases:write', { tags: ['Releases'], parameters: [id('id', 'Release id'), { $ref: '#/components/parameters/IdempotencyKey' }], requestBody: body({ $ref: '#/components/schemas/TrackPatch' }), responses: { 201: json(obj, 'Created'), default: err } }) },
      '/releases/{id}/tracks/{trackId}': {
        patch: writeOp('Edit a track', 'aiDisclosure and its confirmations merge with what is already stored.', 'releases:write', { tags: ['Releases'], parameters: [id('id', 'Release id'), id('trackId', 'Track id'), { $ref: '#/components/parameters/IdempotencyKey' }], requestBody: body({ $ref: '#/components/schemas/TrackPatch' }), responses: { 200: json(obj), default: err } }),
        delete: { tags: ['Releases'], 'x-scope': 'releases:write', summary: 'Remove a track', parameters: [id('id', 'Release id'), id('trackId', 'Track id')], responses: { 200: json(obj), default: err } },
      },
      '/releases/{id}/validate': { post: { tags: ['Releases'], 'x-scope': 'releases:read', summary: 'Run every store rule and CMG policy check', parameters: [id('id', 'Release id')], responses: { 200: json({ type: 'object', properties: { report: { $ref: '#/components/schemas/Report' } } }), default: err } } },
      '/releases/{id}/submit': { post: writeOp('Submit for review and delivery', 'Live keys follow the owner\'s approval policy (may return `pending_approval`). Test keys simulate review; pass `simulate` to force an outcome. 422 `release_not_ready` includes the report.', 'releases:submit', { tags: ['Releases'], parameters: [id('id', 'Release id'), { $ref: '#/components/parameters/IdempotencyKey' }], requestBody: { required: false, content: { 'application/json': { schema: { $ref: '#/components/schemas/SubmitBody' } } } }, responses: { 200: json({ $ref: '#/components/schemas/ReleaseEnvelope' }), default: err } }) },
      '/releases/{id}/takedown': { post: writeOp('Request removal from stores', '', 'releases:submit', { tags: ['Releases'], parameters: [id('id', 'Release id'), { $ref: '#/components/parameters/IdempotencyKey' }], responses: { 200: json(obj), default: err } }) },
      '/actions/{id}': { get: { tags: ['Approvals'], 'x-scope': 'releases:read', summary: 'Status of a request waiting for the owner', parameters: [id('id', 'Action id')], responses: { 200: json(obj), default: err } } },
      '/boosts': { get: { tags: ['Boosts'], 'x-scope': 'releases:read', summary: 'Boost catalog with prices for the owner\'s plan, credits and spend cap', responses: { 200: json(obj), default: err } } },
      '/boosts/purchase': { post: writeOp('Buy a boost (live keys only)', 'Must fit the agent\'s monthly spend cap. May return `pending_approval`.', 'boosts:purchase', { tags: ['Boosts'], requestBody: body({ $ref: '#/components/schemas/BoostBody' }), responses: { 201: json(obj, 'Created'), default: err } }) },
      '/analytics': { get: { tags: ['Analytics'], 'x-scope': 'analytics:read', summary: 'Streams and revenue for one of your releases', parameters: [{ name: 'releaseId', in: 'query', required: true, schema: { type: 'string', format: 'uuid' } }, { name: 'days', in: 'query', schema: { type: 'integer', minimum: 7, maximum: 730 } }], responses: { 200: json(obj), default: err } } },
      '/webhooks': {
        get: { tags: ['Webhooks'], 'x-scope': 'webhooks:manage', summary: 'List endpoints (this key\'s mode)', responses: { 200: json(obj), default: err } },
        post: writeOp('Add an endpoint', 'Returns the signing secret once. Each delivery carries `CMG-Signature: t=<unix>,v1=<hex HMAC-SHA256(secret, "<t>.<raw body>")>`. Failed deliveries retry with backoff for about a day.', 'webhooks:manage', { tags: ['Webhooks'], requestBody: body({ $ref: '#/components/schemas/WebhookBody' }, { url: 'https://agent.example/hooks/cmg', events: ['release.live', 'release.changes_requested'] }), responses: { 201: json(obj, 'Created'), default: err } }),
      },
      '/webhooks/deliveries': { get: { tags: ['Webhooks'], 'x-scope': 'webhooks:manage', summary: 'Recent delivery attempts', responses: { 200: json(obj), default: err } } },
      '/webhooks/{id}': { delete: { tags: ['Webhooks'], 'x-scope': 'webhooks:manage', summary: 'Delete an endpoint', parameters: [id('id', 'Endpoint id')], responses: { 200: json(obj), default: err } } },
      '/webhooks/{id}/test': { post: { tags: ['Webhooks'], 'x-scope': 'webhooks:manage', summary: 'Send a `ping` event', parameters: [id('id', 'Endpoint id')], responses: { 200: json(obj), default: err } } },
    },
    components: {
      securitySchemes: { bearer: { type: 'http', scheme: 'bearer', bearerFormat: 'cmg_live_… / cmg_test_…', description: `Scopes: ${Object.entries(SCOPES).map(([k, v]) => `${k} (${v})`).join('; ')}` } },
      parameters: { IdempotencyKey: { name: 'Idempotency-Key', in: 'header', required: false, schema: { type: 'string', maxLength: 200 }, description: 'Makes retries safe: the first response is replayed for 24 h.' } },
      responses: {
        Error: {
          description: 'Error',
          content: { 'application/json': { schema: { type: 'object', properties: { error: { type: 'object', required: ['code', 'message'], properties: { code: { type: 'string' }, message: { type: 'string' }, issues: { type: 'array', items: obj }, report: { $ref: '#/components/schemas/Report' } } } } } } },
        },
      },
      schemas: {
        CreateRelease: schema(CreateRelease),
        ReleasePatch: schema(ReleasePatch),
        TrackPatch: schema(TrackPatch),
        UploadIngest: schema(UploadIngest),
        UploadSlot: schema(UploadSlot),
        SubmitBody: schema(SubmitBody),
        BoostBody: schema(BoostBody),
        WebhookBody: schema(WebhookBody),
        File: { type: 'object', properties: { id: { type: 'string', format: 'uuid' }, kind: { enum: ['audio', 'cover', 'consent'] }, status: { enum: ['pending', 'processing', 'ready', 'rejected'] }, meta: obj, rejectReason: { type: ['string', 'null'] } } },
        Report: {
          type: 'object',
          properties: {
            ready: { type: 'boolean' }, errors: { type: 'integer' }, warnings: { type: 'integer' }, score: { type: 'integer' },
            issues: { type: 'array', items: { type: 'object', properties: { level: { enum: ['error', 'warning', 'tip'] }, field: { type: 'string', examples: ['tracks[0].aiDisclosure.confirmations.ownsRights'] }, message: { type: 'string' }, fix: {} } } },
          },
        },
        ReleaseEnvelope: {
          type: 'object',
          properties: {
            release: { type: 'object', additionalProperties: true, properties: { id: { type: 'string' }, status: { enum: ['draft', 'in_review', 'changes_requested', 'approved', 'delivered', 'live', 'takedown_requested', 'taken_down', 'rejected'] }, sandbox: { type: 'boolean' }, tracks: { type: 'array', items: obj }, deliveries: { type: 'array', items: obj }, smartLinkUrl: { type: ['string', 'null'] } } },
            report: { $ref: '#/components/schemas/Report' },
            pendingApprovals: { type: 'array', items: obj },
            submission: { type: 'object', properties: { status: { enum: ['draft', 'submitted', 'pending_approval', 'not_ready'] }, actionId: { type: 'string' } } },
          },
        },
      },
    },
  }
  return cached
}
