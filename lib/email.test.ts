import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { captureException } from '@sentry/nextjs';
import { emailSkonfigurowany, wyslijEmail, wyslijZaproszenieMailowe } from './email';

/**
 * Klient Resenda jest cienki, więc testujemy rzeczy, które naprawdę mogą
 * zniknąć z kodu: nagłówki i payload żądania, zachowanie bez klucza (aplikacja
 * musi działać dalej) oraz to, że błąd API nie rzuca wyjątku, tylko trafia
 * do Sentry.
 */

vi.mock('server-only', () => ({}));
vi.mock('@sentry/nextjs', () => ({ captureException: vi.fn() }));

const sentry = vi.mocked(captureException);
const fetchMock = vi.fn();

function odpowiedz(status: number, body = '{"id":"abc"}'): Response {
  return new Response(body, { status });
}

beforeEach(() => {
  fetchMock.mockReset();
  sentry.mockReset();
  vi.stubGlobal('fetch', fetchMock);
  vi.stubEnv('RESEND_API_KEY', 're_test_123');
  vi.stubEnv('EMAIL_FROM', '');
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('emailSkonfigurowany', () => {
  it('patrzy na RESEND_API_KEY, a nie na resztę konfiguracji', () => {
    expect(emailSkonfigurowany()).toBe(true);
    vi.stubEnv('RESEND_API_KEY', '   ');
    expect(emailSkonfigurowany()).toBe(false);
  });
});

describe('wyslijEmail', () => {
  it('bez klucza nic nie wysyła i nie zgłasza błędu', async () => {
    vi.stubEnv('RESEND_API_KEY', '');

    await expect(
      wyslijEmail({ to: 'rodzic@example.com', subject: 'Test', text: 'Treść' }),
    ).resolves.toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(sentry).not.toHaveBeenCalled();
  });

  it('wysyła payload, którego oczekuje Resend', async () => {
    fetchMock.mockResolvedValue(odpowiedz(200));

    const ok = await wyslijEmail({
      to: 'rodzic@example.com',
      subject: 'Zaproszenie do Talent — Jan Kowalski',
      text: 'Treść tekstowa',
      html: '<p>Treść HTML</p>',
    });

    expect(ok).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://api.resend.com/emails');
    expect(init.method).toBe('POST');
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer re_test_123');

    const payload = JSON.parse(String(init.body)) as Record<string, unknown>;
    expect(payload).toMatchObject({
      from: 'Talent <no-reply@talentapp.pl>',
      to: ['rodzic@example.com'],
      subject: 'Zaproszenie do Talent — Jan Kowalski',
      text: 'Treść tekstowa',
      html: '<p>Treść HTML</p>',
    });
  });

  it('EMAIL_FROM podmienia nadawcę, gdy domena jest zweryfikowana', async () => {
    vi.stubEnv('EMAIL_FROM', 'Talent <zaproszenia@talentapp.pl>');
    fetchMock.mockResolvedValue(odpowiedz(200));

    await wyslijEmail({ to: 'rodzic@example.com', subject: 'Test', text: 'Treść' });

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(JSON.parse(String(init.body)).from).toBe('Talent <zaproszenia@talentapp.pl>');
  });

  it('pusty adresat kończy się szybciej niż żądanie do API', async () => {
    await expect(wyslijEmail({ to: '', subject: 'Test', text: 'Treść' })).resolves.toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('odrzucenie przez Resend trafia do Sentry i nie rzuca wyjątku', async () => {
    fetchMock.mockResolvedValue(odpowiedz(422, '{"message":"invalid domain"}'));

    await expect(
      wyslijEmail({ to: 'rodzic@example.com', subject: 'Test', text: 'Treść' }),
    ).resolves.toBe(false);
    expect(sentry).toHaveBeenCalledTimes(1);
    expect(String(sentry.mock.calls[0][0])).toContain('422');
  });

  it('awaria sieci też jest tylko zgłoszeniem, nie wyjątkiem', async () => {
    fetchMock.mockRejectedValue(new Error('socket hang up'));

    await expect(
      wyslijEmail({ to: 'rodzic@example.com', subject: 'Test', text: 'Treść' }),
    ).resolves.toBe(false);
    expect(sentry).toHaveBeenCalledTimes(1);
  });
});

describe('wyslijZaproszenieMailowe', () => {
  it('bierze treść z lib/zaproszenia-mail.ts i adres z zaproszenia', async () => {
    fetchMock.mockResolvedValue(odpowiedz(200));

    const ok = await wyslijZaproszenieMailowe({
      email: 'rodzic@example.com',
      zawodnik: 'Jan Kowalski',
      druzyna: 'Orły',
      linkZaproszenia: 'https://www.talentapp.pl/zaproszenia/abc123',
      linkInstalacji: 'https://www.talentapp.pl/instalacja',
      dniWaznosci: 7,
    });

    expect(ok).toBe(true);

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    const payload = JSON.parse(String(init.body)) as Record<string, string>;
    expect(payload.to).toEqual(['rodzic@example.com']);
    expect(payload.subject).toBe('Zaproszenie do Talent — Jan Kowalski');
    expect(payload.text).toContain('https://www.talentapp.pl/zaproszenia/abc123');
    expect(payload.html).toContain('href="https://www.talentapp.pl/zaproszenia/abc123"');
  });
});
