import { parseUTC } from './parseUTC';

describe('parseUTC', () => {
  test('space-separated timestamps without a zone are treated as UTC', () => {
    // json_build_object style — the bug this helper exists to fix
    const date = parseUTC('2026-12-02 23:30:00');

    expect(date.toISOString()).toBe('2026-12-02T23:30:00.000Z');
    expect(date.getUTCFullYear()).toBe(2026);
    expect(date.getUTCMonth()).toBe(11); // December
    expect(date.getUTCDate()).toBe(2);
    expect(date.getUTCHours()).toBe(23);
    expect(date.getUTCMinutes()).toBe(30);
  });

  test('ISO strings without a zone also get a Z suffix', () => {
    expect(parseUTC('2026-12-02T23:30:00').toISOString()).toBe(
      '2026-12-02T23:30:00.000Z'
    );
  });

  test('strings that already end in Z are parsed as-is', () => {
    expect(parseUTC('2026-12-02T23:30:00Z').toISOString()).toBe(
      '2026-12-02T23:30:00.000Z'
    );
    expect(parseUTC('2026-12-02T23:30:00z').toISOString()).toBe(
      '2026-12-02T23:30:00.000Z'
    );
  });

  test('numeric offsets are parsed as-is when Date understands them', () => {
    expect(parseUTC('2026-12-02T23:30:00+00:00').toISOString()).toBe(
      '2026-12-02T23:30:00.000Z'
    );
    // +02:00 means 21:30 UTC
    expect(parseUTC('2026-12-02T23:30:00+02:00').toISOString()).toBe(
      '2026-12-02T21:30:00.000Z'
    );
  });

  test('bare +00 is treated as zoned but Date cannot parse it', () => {
    // The helper's regex matches +00 so we do not append Z; engines still
    // reject the string. Real payloads use Z or +00:00.
    expect(Number.isNaN(parseUTC('2026-12-02T23:30:00+00').getTime())).toBe(
      true
    );
  });
});
