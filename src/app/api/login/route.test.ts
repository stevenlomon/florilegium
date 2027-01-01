import { POST } from './route'; // We're still using the real login handler!
import { cookies } from 'next/headers';

// This is the first file in the codebase that covers mocked route testing! All previous test files
// only cover pure helper functions. Before I continue, out of my own curiosity, I just wanna see if we 
// did this in our DevOps and Testing course; what vitest methods we used. Compare and contrast to what 
// Grok has written if we used anything different

// Right. https://github.com/sibala/FSU25D-devops/tree/main
// We used vitest but no mockQuery, mockCompare etc. If I understand it correctly, the closest equivalent
// would be `vi.stubGlobal("fetch", vi.fn())`, then `fetch.mockResolvedValueOnce(...)`. And that stubbed 
// DummyJSON, not Postgres.
// We never needed `vi.hoisted()` since we never used `vi.mock()`. If I understand correctly, the variable
// declarations here are like fake functions that are used in the `vi.mock()` calls underneath
const { mockQuery, mockCompare, mockCookieSet } = vi.hoisted(() => ({
  mockQuery: vi.fn(),
  mockCompare: vi.fn(),
  mockCookieSet: vi.fn(),
}));

// The mock setup that uses the "fake functions" created by `vi.hoisted()`.
// These replace only the outside pieces that the real imported handler talks to. They copy the *shape* of
// those pieces, not the real behavior

// The database is the farthest from the real thing. It never runs SQL. It only checks whether the query text 
// contains `'WHERE username'`, `'LOWER(email)'`, or `'hashed_password'`, then returns made-up rows.
vi.mock('@/lib/db', () => ({
  pool: { query: mockQuery },
}));

// The following three are rather close to the real implementation
vi.mock('next/headers', () => ({
  cookies: vi.fn(async () => ({
    set: mockCookieSet,
  })),
}));

vi.mock('bcrypt', () => ({
  default: {
    compare: mockCompare,
  },
}));

vi.mock('jose', () => {
  class SignJWT {
    setProtectedHeader() {
      return this;
    }
    setIssuedAt() {
      return this;
    }
    setExpirationTime() {
      return this;
    }
    async sign() {
      return 'test-session-token';
    }
  }

  return { SignJWT };
});

type UserRow = {
  id: number;
  username: string;
  email: string | null;
  email_verified: boolean;
};

const HASHED_PASSWORD = 'hashed-password';
const CORRECT_PASSWORD = 'correct-password';

const verifiedUser: UserRow = {
  id: 11,
  username: 'BobTheReader',
  email: 'bob@example.com',
  email_verified: true,
};

const unverifiedUser: UserRow = {
  id: 12,
  username: 'BobTheAvidReader',
  email: 'avid@example.com',
  email_verified: false,
};

const noEmailUser: UserRow = {
  id: 13,
  username: 'BobbyBoy',
  email: null,
  email_verified: false,
};

function sqlAndValues(sqlOrConfig: string | { text: string; values?: unknown[] }, maybeValues?: unknown[]) {
  if (typeof sqlOrConfig === 'string') {
    return { sql: sqlOrConfig, values: maybeValues ?? [] };
  }

  return { sql: sqlOrConfig.text, values: sqlOrConfig.values ?? [] };
}

function stubUsers(users: UserRow[]) {
  mockQuery.mockImplementation(async (sqlOrConfig: string | { text: string; values?: unknown[] }, maybeValues?: unknown[]) => {
    const { sql, values } = sqlAndValues(sqlOrConfig, maybeValues);

    if (sql.includes('WHERE username')) {
      const identifier = values[0];
      return { rows: users.filter((user) => user.username === identifier) };
    }

    if (sql.includes('LOWER(email)')) {
      const identifier = String(values[0] ?? '').toLowerCase();
      return {
        rows: users.filter((user) => user.email !== null && user.email.toLowerCase() === identifier),
      };
    }

    if (sql.includes('hashed_password')) {
      const userId = values[0];
      const user = users.find((row) => row.id === userId);
      return { rows: user ? [{ hashed_password: HASHED_PASSWORD }] : [] };
    }

    throw new Error(`Unexpected query: ${sql}`);
  });
}

function loginRequest(body: Record<string, unknown>) {
  return new Request('http://localhost/api/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

async function readJson(response: Response) {
  return response.json() as Promise<{
    success: string;
    reason?: string;
    data?: { id: number; username: string };
  }>;
}

describe('POST /api/login', () => {
  beforeEach(() => {
    mockQuery.mockReset();
    mockCompare.mockReset();
    mockCookieSet.mockReset();
    vi.mocked(cookies).mockClear();
    stubUsers([verifiedUser, unverifiedUser, noEmailUser]);
    mockCompare.mockImplementation(async (password: string) => password === CORRECT_PASSWORD);
  });

  test('username match with a verified email sets a session cookie', async () => {
    const response = await POST(loginRequest({
      username: 'BobTheReader',
      password: CORRECT_PASSWORD,
    }));
    const body = await readJson(response);

    expect(response.status).toBe(200);
    expect(body).toEqual({
      success: 'ok',
      data: { id: 11, username: 'BobTheReader' },
    });
    expect(mockCookieSet).toHaveBeenCalledWith(
      'florilegium-session',
      'test-session-token',
      expect.objectContaining({
        httpOnly: true,
        sameSite: 'lax',
        path: '/',
      }),
    );
  });

  test('email match ignores casing and still logs in', async () => {
    const response = await POST(loginRequest({
      username: 'Bob@Example.COM',
      password: CORRECT_PASSWORD,
    }));
    const body = await readJson(response);

    expect(response.status).toBe(200);
    expect(body.data).toEqual({ id: 11, username: 'BobTheReader' });
    expect(mockCookieSet).toHaveBeenCalledTimes(1);
  });

  test('username lookup runs before email lookup', async () => {
    await POST(loginRequest({
      username: 'BobTheReader',
      password: CORRECT_PASSWORD,
    }));

    const sqlCalls = mockQuery.mock.calls.map(([sqlOrConfig]) =>
      typeof sqlOrConfig === 'string' ? sqlOrConfig : sqlOrConfig.text,
    );

    expect(sqlCalls[0]).toContain('WHERE username');
    expect(sqlCalls.some((sql) => sql.includes('LOWER(email)'))).toBe(false);
  });

  test('email lookup runs only after a username miss', async () => {
    await POST(loginRequest({
      username: 'bob@example.com',
      password: CORRECT_PASSWORD,
    }));

    const sqlCalls = mockQuery.mock.calls.map(([sqlOrConfig]) =>
      typeof sqlOrConfig === 'string' ? sqlOrConfig : sqlOrConfig.text,
    );

    expect(sqlCalls[0]).toContain('WHERE username');
    expect(sqlCalls[1]).toContain('LOWER(email)');
  });

  test('an account with no email can still log in', async () => {
    const response = await POST(loginRequest({
      username: 'BobbyBoy',
      password: CORRECT_PASSWORD,
    }));
    const body = await readJson(response);

    expect(response.status).toBe(200);
    expect(body.data).toEqual({ id: 13, username: 'BobbyBoy' });
    expect(mockCookieSet).toHaveBeenCalledTimes(1);
  });

  test('empty identifier returns 401 and sets no cookie', async () => {
    const response = await POST(loginRequest({
      username: '   ',
      password: CORRECT_PASSWORD,
    }));
    const body = await readJson(response);

    expect(response.status).toBe(401);
    expect(body).toEqual({ success: 'not ok' });
    expect(mockQuery).not.toHaveBeenCalled();
    expect(mockCookieSet).not.toHaveBeenCalled();
  });

  test('unknown identifier returns 401 and sets no cookie', async () => {
    const response = await POST(loginRequest({
      username: 'NobodyHere',
      password: CORRECT_PASSWORD,
    }));
    const body = await readJson(response);

    expect(response.status).toBe(401);
    expect(body).toEqual({ success: 'not ok' });
    expect(mockCookieSet).not.toHaveBeenCalled();
  });

  test('wrong password returns 401 and sets no cookie', async () => {
    const response = await POST(loginRequest({
      username: 'BobTheReader',
      password: 'wrong-password',
    }));
    const body = await readJson(response);

    expect(response.status).toBe(401);
    expect(body).toEqual({ success: 'not ok' });
    expect(mockCookieSet).not.toHaveBeenCalled();
  });

  test('unverified email returns 403 even with the correct password', async () => {
    const response = await POST(loginRequest({
      username: 'BobTheAvidReader',
      password: CORRECT_PASSWORD,
    }));
    const body = await readJson(response);

    expect(response.status).toBe(403);
    expect(body).toEqual({
      success: 'not ok',
      reason: 'email_not_verified',
    });
    expect(mockCookieSet).not.toHaveBeenCalled();
  });
});
