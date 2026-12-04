import {
  getLocalMonthDay,
  getSeasonalHomeGreeting,
  parseBirthMonthDay,
  resolveSeason,
} from '@/core/theme/seasonal';

describe('seasonal', () => {
  it('resolves New Year from Jan 1 to Jan 6 and default on Jan 7', () => {
    expect(
      resolveSeason({ now: new Date('2026-01-01T15:00:00Z'), timezone: 'America/Costa_Rica' }),
    ).toBe('newyear');
    expect(
      resolveSeason({ now: new Date('2026-01-06T15:00:00Z'), timezone: 'America/Costa_Rica' }),
    ).toBe('newyear');
    expect(
      resolveSeason({ now: new Date('2026-01-07T15:00:00Z'), timezone: 'America/Costa_Rica' }),
    ).toBe('default');
  });

  it('resolves Costa Rica Independence from Sep 10 to Sep 20', () => {
    expect(
      resolveSeason({ now: new Date('2026-09-09T15:00:00Z'), timezone: 'America/Costa_Rica' }),
    ).toBe('default');
    expect(
      resolveSeason({ now: new Date('2026-09-10T15:00:00Z'), timezone: 'America/Costa_Rica' }),
    ).toBe('costarica');
    expect(
      resolveSeason({ now: new Date('2026-09-15T15:00:00Z'), timezone: 'America/Costa_Rica' }),
    ).toBe('costarica');
    expect(
      resolveSeason({ now: new Date('2026-09-20T15:00:00Z'), timezone: 'America/Costa_Rica' }),
    ).toBe('costarica');
    expect(
      resolveSeason({ now: new Date('2026-09-21T15:00:00Z'), timezone: 'America/Costa_Rica' }),
    ).toBe('default');
  });

  it('resolves birthday when month and day match birth_date (including over Christmas)', () => {
    expect(
      resolveSeason({
        now: new Date('2026-05-14T15:00:00Z'),
        timezone: 'America/Costa_Rica',
        birthDate: '1999-05-14',
      }),
    ).toBe('birthday');

    // Birthday on Dec 15 takes precedence over the month-long Christmas range
    expect(
      resolveSeason({
        now: new Date('2026-12-15T15:00:00Z'),
        timezone: 'America/Costa_Rica',
        birthDate: '1999-12-15',
      }),
    ).toBe('birthday');

    // Null birthDate falls back to normal season
    expect(
      resolveSeason({
        now: new Date('2026-12-15T15:00:00Z'),
        timezone: 'America/Costa_Rica',
        birthDate: null,
      }),
    ).toBe('christmas');
  });

  it('resolves Halloween from Oct 25 to Oct 31 and Christmas across all of December', () => {
    expect(
      resolveSeason({ now: new Date('2026-10-24T15:00:00Z'), timezone: 'America/Costa_Rica' }),
    ).toBe('default');
    expect(
      resolveSeason({ now: new Date('2026-10-25T15:00:00Z'), timezone: 'America/Costa_Rica' }),
    ).toBe('halloween');
    expect(
      resolveSeason({ now: new Date('2026-10-31T15:00:00Z'), timezone: 'America/Costa_Rica' }),
    ).toBe('halloween');
    expect(
      resolveSeason({ now: new Date('2026-11-01T15:00:00Z'), timezone: 'America/Costa_Rica' }),
    ).toBe('default');
    expect(
      resolveSeason({ now: new Date('2026-12-01T15:00:00Z'), timezone: 'America/Costa_Rica' }),
    ).toBe('christmas');
    expect(
      resolveSeason({ now: new Date('2026-12-31T15:00:00Z'), timezone: 'America/Costa_Rica' }),
    ).toBe('christmas');
  });

  it('respects user timezone near midnight UTC boundaries', () => {
    // 2026-12-01T02:00:00Z is still Nov 30 20:00 in Costa Rica (UTC-6)
    expect(getLocalMonthDay(new Date('2026-12-01T02:00:00Z'), 'America/Costa_Rica')).toEqual({
      month: 11,
      day: 30,
    });
    expect(
      resolveSeason({ now: new Date('2026-12-01T02:00:00Z'), timezone: 'America/Costa_Rica' }),
    ).toBe('default');
  });

  it('parses birth dates safely and returns discreet greetings', () => {
    expect(parseBirthMonthDay('1998-07-22')).toEqual({ month: 7, day: 22 });
    expect(parseBirthMonthDay('invalid')).toBeNull();
    expect(parseBirthMonthDay(null)).toBeNull();

    expect(getSeasonalHomeGreeting('christmas')).toBe('Felices fiestas');
    expect(getSeasonalHomeGreeting('birthday', 'Alberto N.')).toBe('Feliz cumpleaños, Alberto');
    expect(getSeasonalHomeGreeting('default')).toBeNull();
  });
});
