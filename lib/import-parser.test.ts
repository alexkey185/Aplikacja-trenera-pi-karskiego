import { describe, expect, it } from 'vitest';
import {
  detectEncodingIssue,
  parseImportText,
  rowsToInsert,
  sanitizeForCsv,
} from '@/lib/import-parser';

describe('detectEncodingIssue', () => {
  it('nie zgłasza problemu dla poprawnego polskiego tekstu', () => {
    expect(detectEncodingIssue('Łukasz Żółć, ąę')).toBe(false);
  });

  it('zgłasza problem przy znaku zastępczym U+FFFD', () => {
    expect(detectEncodingIssue('Zawodnik \uFFFD')).toBe(true);
  });

  it('zgłasza problem przy typowych artefaktach mojibake', () => {
    expect(detectEncodingIssue('Ĺukasz')).toBe(true);
    expect(detectEncodingIssue('MĂźller')).toBe(true);
  });
});

describe('parseImportText — puste wejście', () => {
  it('zwraca isEmpty dla tekstu składającego się z białych znaków', () => {
    const r = parseImportText('   \n\t\n ');
    expect(r.isEmpty).toBe(true);
    expect(r.rows).toHaveLength(0);
    expect(r.totalLines).toBe(0);
  });
});

describe('parseImportText — parsowanie wierszy', () => {
  it('czyta CSV z przecinkami', () => {
    const r = parseImportText('Ala,Kowalska,2015,7,br,600100200');
    expect(r.rows).toHaveLength(1);
    expect(r.validCount).toBe(1);
    expect(r.errorCount).toBe(0);
    expect(r.rows[0].data).toEqual({
      imie: 'Ala',
      nazwisko: 'Kowalska',
      rocznik: 2015,
      numer: 7,
      pozycja: 'Bramkarz',
      kontakt_rodzica: '600100200',
      notatki: null,
    });
  });

  it('czyta CSV ze średnikami i tabulatorami', () => {
    expect(parseImportText('Jan;Nowak;2014;9;ob').rows[0].data?.pozycja).toBe('Obrońca');
    expect(parseImportText('Jan\tNowak\t2014\t9\tna').rows[0].data?.pozycja).toBe('Napastnik');
  });

  it('usuwa cudzysłowy otaczające wartości', () => {
    const r = parseImportText('"Ala","Kowalska","2015","7"');
    expect(r.rows[0].data?.imie).toBe('Ala');
    expect(r.rows[0].data?.numer).toBe(7);
  });

  it('pomija wiersz nagłówkowy', () => {
    const r = parseImportText('imię,nazwisko,rocznik,numer\nAla,Kowalska,2015,7');
    expect(r.rows).toHaveLength(1);
    expect(r.totalLines).toBe(2);
    expect(r.validCount).toBe(1);
    expect(r.rows[0].line).toBe(2);
  });

  it('nie pomija nagłówka, jeśli pierwsze słowo nie jest znane', () => {
    const r = parseImportText('zawodnik,nazwisko\nAla,Kowalska');
    expect(r.rows).toHaveLength(2);
    expect(r.rows[0].displayData.imie).toBe('zawodnik');
  });

  it('normalizuje skróty pozycji i zostawia nieznane wartości bez zmian', () => {
    expect(parseImportText('Ala,Kowalska,2015,1,GK').rows[0].data?.pozycja).toBe('Bramkarz');
    expect(parseImportText('Ala,Kowalska,2015,1,midfielder').rows[0].data?.pozycja).toBe(
      'Pomocnik'
    );
    expect(parseImportText('Ala,Kowalska,2015,1,Skrzydłowy').rows[0].data).toBeNull();
    expect(parseImportText('Ala,Kowalska,2015,1,Skrzydłowy').rows[0].status).toBe('error');
  });

  it('pomija puste linie, ale liczy tylko niepuste', () => {
    const r = parseImportText('Ala,Kowalska,2015,7\n\n\nJan,Nowak,2014,9\n');
    expect(r.rows).toHaveLength(2);
    expect(r.totalLines).toBe(2);
    expect(r.validCount).toBe(2);
  });

  it('raportuje brak imienia i nazwiska', () => {
    const r = parseImportText('A,K,2015,7');
    expect(r.rows[0].status).toBe('error');
    expect(r.rows[0].messages).toEqual([
      'Brak imienia (min. 2 znaki)',
      'Brak nazwiska (min. 2 znaki)',
    ]);
    expect(r.errorCount).toBe(1);
  });

  it('waliduje zakres rocznika i numeru', () => {
    const r = parseImportText('Ala,Kowalska,1800,7');
    expect(r.rows[0].messages[0]).toContain('Nieprawidłowy rocznik');

    const n = parseImportText('Ala,Kowalska,2015,120');
    expect(n.rows[0].messages[0]).toContain('Nieprawidłowy numer');
  });

  it('zostawia displayData nawet dla błędnego wiersza', () => {
    const r = parseImportText('Ala,,2015,7');
    expect(r.rows[0].displayData.imie).toBe('Ala');
    expect(r.rows[0].displayData.pozycja).toBe('');
    expect(r.rows[0].messages).toContain('Brak nazwiska (min. 2 znaki)');
    expect(r.rows[0].data).toBeNull();
  });

  it('miesza wiersze poprawne i błędne, licząc oba', () => {
    const r = parseImportText('Ala,Kowalska,2015,7\nX,Y,2015,7\nJan,Nowak,2014,9');
    expect(r.validCount).toBe(2);
    expect(r.errorCount).toBe(1);
    expect(r.validCount + r.errorCount).toBe(r.rows.length);
  });

  it('przekazuje flagę problemu z kodowaniem', () => {
    expect(parseImportText('Ala,Kowalska,2015,7').encodingIssue).toBe(false);
    expect(parseImportText('Ĺukasz,Kowalski,2015,7').encodingIssue).toBe(true);
  });
});

describe('rowsToInsert', () => {
  it('zwraca tylko wiersze poprawne i bez wartości null', () => {
    const r = parseImportText('Ala,Kowalska,2015,7\nX,Y,2015,7');
    const rows = rowsToInsert(r);
    expect(rows).toHaveLength(1);
    expect(rows[0].imie).toBe('Ala');
    expect(rows[0].rocznik).toBe(2015);
  });

  it('zwraca pustą tablicę, gdy wszystko jest błędne', () => {
    expect(rowsToInsert(parseImportText('A,B'))).toEqual([]);
  });
});

describe('sanitizeForCsv', () => {
  it('neutralizuje formuły Excela apostrofem', () => {
    expect(sanitizeForCsv('=SUM(A1)')).toBe("'=SUM(A1)");
    expect(sanitizeForCsv('+48 600')).toBe("'+48 600");
    expect(sanitizeForCsv('-1')).toBe("'-1");
    expect(sanitizeForCsv('@user')).toBe("'@user");
  });

  it('nie rusza zwykłego tekstu', () => {
    expect(sanitizeForCsv('Kowalska')).toBe('Kowalska');
    expect(sanitizeForCsv('Ala 1')).toBe('Ala 1');
  });

  it('zamienia null i undefined na pusty string', () => {
    expect(sanitizeForCsv(null)).toBe('');
    expect(sanitizeForCsv(undefined)).toBe('');
    expect(sanitizeForCsv('')).toBe('');
  });
});
