import { parseTextSegments } from '@/shared/utils/linkUtils';

describe('parseTextSegments', () => {
  it('returns plain text segment when no links exist', () => {
    expect(parseTextSegments('Llevar documento impreso')).toEqual([
      { text: 'Llevar documento impreso', href: null },
    ]);
  });

  it('detects https links with query params and preserves surrounding text', () => {
    const note = 'Reunión: https://teams.microsoft.com/meet/2156294906868778?p=G45uBg5Yuv4ZfX3b1y.';
    expect(parseTextSegments(note)).toEqual([
      { text: 'Reunión: ', href: null },
      {
        text: 'https://teams.microsoft.com/meet/2156294906868778?p=G45uBg5Yuv4ZfX3b1y',
        href: 'https://teams.microsoft.com/meet/2156294906868778?p=G45uBg5Yuv4ZfX3b1y',
      },
      { text: '.', href: null },
    ]);
  });

  it('normalizes www links to https and handles multiple links', () => {
    const note = 'Ver www.ejemplo.com/ruta y http://localhost:3000/test, listo';
    expect(parseTextSegments(note)).toEqual([
      { text: 'Ver ', href: null },
      { text: 'www.ejemplo.com/ruta', href: 'https://www.ejemplo.com/ruta' },
      { text: ' y ', href: null },
      { text: 'http://localhost:3000/test', href: 'http://localhost:3000/test' },
      { text: ', listo', href: null },
    ]);
  });
});
