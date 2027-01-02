// Still the real POST route and a similar mock setup as the mocked route tests for login!
import { POST } from './route';

const {
  mockQuery,
  mockGetCurrentUser,
  mockEnsureCanonical,
  mockFindCanonical,
  mockListMembers,
  mockResolveOlWorkId,
  mockListEditionIds,
} = vi.hoisted(() => ({
  mockQuery: vi.fn(),
  mockGetCurrentUser: vi.fn(),
  mockEnsureCanonical: vi.fn(),
  mockFindCanonical: vi.fn(),
  mockListMembers: vi.fn(),
  mockResolveOlWorkId: vi.fn(),
  mockListEditionIds: vi.fn(),
}));

vi.mock('@/lib/db', () => ({
  pool: { query: mockQuery },
}));

vi.mock('@/lib/auth', () => ({
  getCurrentUser: mockGetCurrentUser,
}));

vi.mock('@/lib/canonical/cluster', () => ({
  ensureCanonicalForIdentifier: mockEnsureCanonical,
  findExistingCanonicalForIdentifier: mockFindCanonical,
}));

vi.mock('@/lib/db/canonical', () => ({
  listMembers: mockListMembers,
}));

vi.mock('@/lib/canonical/ol', () => ({
  isOlIdentifier: (value: string) => /^OL\d+[WM]$/i.test(value),
  resolveOlWorkId: mockResolveOlWorkId,
  listEditionIdsForOlWork: mockListEditionIds,
  mapPool: async <T, R>(items: T[], _limit: number, mapper: (item: T) => Promise<R>) =>
    Promise.all(items.map((item) => mapper(item))),
}));

type QueryArg = string | { text: string; values?: unknown[] };

type ShelfRow = {
  id: string;
  book_id: number;
  status_id: number;
  canonical_work_id?: string | null;
  external_id?: string | null;
};

const signedInUser = { id: 11, username: 'BobTheReader' };
const REQUESTED_BOOK_ID = 751;
const SIBLING_BOOK_ID = 752;
const STATUS_ID = 1;
const CANONICAL_ID = '64004258-e621-467e-8d7a-fc9f4449e0a4';

function sqlAndValues(sqlOrConfig: QueryArg, maybeValues?: unknown[]) {
  if (typeof sqlOrConfig === 'string') {
    return { sql: sqlOrConfig, values: maybeValues ?? [] };
  }

  return { sql: sqlOrConfig.text, values: sqlOrConfig.values ?? [] };
}

function stubBookshelf(options: {
  externalId?: string | null;
  existing?: ShelfRow | null;
  inserted?: ShelfRow & { user_id: number };
}) {
  const {
    externalId = 'OL13725921W',
    existing = null,
    inserted = {
      id: 'new-shelf-item',
      user_id: signedInUser.id,
      book_id: REQUESTED_BOOK_ID,
      status_id: STATUS_ID,
    },
  } = options;

  mockQuery.mockImplementation(async (sqlOrConfig: QueryArg, maybeValues?: unknown[]) => {
    const { sql } = sqlAndValues(sqlOrConfig, maybeValues);

    if (sql.includes('SELECT external_id FROM "Book"')) {
      return { rows: externalId ? [{ external_id: externalId }] : [{}] };
    }

    if (sql.includes('FROM "Bookshelf_Item"') && sql.includes('canonical_work_id')) {
      const rows = existing
        ? [{
            canonical_work_id: null,
            external_id: externalId,
            ...existing,
          }]
        : [];
      return {
        rows,
        rowCount: rows.length,
      };
    }

    if (sql.includes('INSERT INTO "Bookshelf_Item"')) {
      return { rows: [inserted] };
    }

    throw new Error(`Unexpected query: ${sql}`);
  });
}

function addRequest(body: Record<string, unknown>) {
  return new Request('http://localhost/api/bookshelf', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

function insertWasCalled() {
  return mockQuery.mock.calls.some(([sqlOrConfig]) => {
    const sql = typeof sqlOrConfig === 'string' ? sqlOrConfig : sqlOrConfig.text;
    return sql.includes('INSERT INTO "Bookshelf_Item"');
  });
}

async function readJson(response: Response) {
  return response.json() as Promise<{
    success?: string;
    error?: string;
    data?: { id: string; user_id: number; book_id: number; status_id: number };
  }>;
}

describe('POST /api/bookshelf', () => {
  beforeEach(() => {
    mockQuery.mockReset();
    mockGetCurrentUser.mockReset();
    mockEnsureCanonical.mockReset();
    mockFindCanonical.mockReset();
    mockListMembers.mockReset();
    mockResolveOlWorkId.mockReset();
    mockListEditionIds.mockReset();
    mockGetCurrentUser.mockResolvedValue(signedInUser);
    mockEnsureCanonical.mockResolvedValue({ id: CANONICAL_ID });
    mockFindCanonical.mockResolvedValue({ id: CANONICAL_ID });
    mockResolveOlWorkId.mockImplementation(async (identifier: string) => identifier);
    mockListEditionIds.mockResolvedValue([]);
    mockListMembers.mockResolvedValue([
      { canonical_work_id: CANONICAL_ID, ol_work_id: 'OL13725921W', is_anchor: true, edition_count: 1 },
      { canonical_work_id: CANONICAL_ID, ol_work_id: 'OL999W', is_anchor: false, edition_count: 1 },
    ]);
    stubBookshelf({});
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    vi.spyOn(console, 'log').mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  test('no signed-in user returns 401 and does not insert', async () => {
    mockGetCurrentUser.mockResolvedValue(null);

    const response = await POST(addRequest({
      book_id: REQUESTED_BOOK_ID,
      status_id: STATUS_ID,
    }));
    const body = await readJson(response);

    expect(response.status).toBe(401);
    expect(body).toEqual({ error: 'Unauthorized' });
    expect(mockQuery).not.toHaveBeenCalled();
  });

  test('signed-in user can add a book that is not already on the shelf', async () => {
    const response = await POST(addRequest({
      book_id: REQUESTED_BOOK_ID,
      status_id: STATUS_ID,
    }));
    const body = await readJson(response);

    expect(response.status).toBe(200);
    expect(body).toEqual({
      success: 'ok',
      data: {
        id: 'new-shelf-item',
        user_id: signedInUser.id,
        book_id: REQUESTED_BOOK_ID,
        status_id: STATUS_ID,
      },
    });
    expect(insertWasCalled()).toBe(true);
  });

  test('same book already on the shelf returns the existing item and skips insert', async () => {
    stubBookshelf({
      existing: {
        id: 'existing-shelf-item',
        book_id: REQUESTED_BOOK_ID,
        status_id: 2,
      },
    });

    const response = await POST(addRequest({
      book_id: REQUESTED_BOOK_ID,
      status_id: STATUS_ID,
    }));
    const body = await readJson(response);

    expect(response.status).toBe(200);
    expect(body).toEqual({
      success: 'ok',
      data: {
        id: 'existing-shelf-item',
        user_id: signedInUser.id,
        book_id: REQUESTED_BOOK_ID,
        status_id: 2,
      },
    });
    expect(insertWasCalled()).toBe(false);
  });

  test('Canonical Work sibling already on the shelf returns that existing item', async () => {
    stubBookshelf({
      existing: {
        id: 'sibling-shelf-item',
        book_id: SIBLING_BOOK_ID,
        status_id: 3,
        external_id: 'OL999W',
      },
    });

    const response = await POST(addRequest({
      book_id: REQUESTED_BOOK_ID,
      status_id: STATUS_ID,
    }));
    const body = await readJson(response);

    expect(response.status).toBe(200);
    expect(body.data).toEqual({
      id: 'sibling-shelf-item',
      user_id: signedInUser.id,
      book_id: SIBLING_BOOK_ID,
      status_id: 3,
    });
    expect(insertWasCalled()).toBe(false);
  });

  test('edition already on the shelf returns that existing item when adding the parent work', async () => {
    mockListEditionIds.mockResolvedValue(['OL27900620M']);
    stubBookshelf({
      externalId: 'OL23166W',
      existing: {
        id: 'edition-shelf-item',
        book_id: SIBLING_BOOK_ID,
        status_id: 4,
        external_id: 'OL27900620M',
      },
    });

    const response = await POST(addRequest({
      book_id: REQUESTED_BOOK_ID,
      status_id: STATUS_ID,
    }));
    const body = await readJson(response);

    expect(response.status).toBe(200);
    expect(body.data).toEqual({
      id: 'edition-shelf-item',
      user_id: signedInUser.id,
      book_id: SIBLING_BOOK_ID,
      status_id: 4,
    });
    expect(insertWasCalled()).toBe(false);
  });

  test('clustering failure still inserts the book', async () => {
    mockEnsureCanonical.mockRejectedValue(new Error('cluster failed'));

    const response = await POST(addRequest({
      book_id: REQUESTED_BOOK_ID,
      status_id: STATUS_ID,
    }));
    const body = await readJson(response);

    expect(response.status).toBe(200);
    expect(body.success).toBe('ok');
    expect(body.data?.book_id).toBe(REQUESTED_BOOK_ID);
    expect(insertWasCalled()).toBe(true);
  });
});
