import { describe, expect, it } from 'vitest';
import { daneProfilu, rozbijPelneImie } from './profil';

/**
 * Konto założone formularzem rejestracji ma w metadanych tylko `full_name`
 * (jedno pole „Imię i nazwisko”), a formularz profilu czyta osobne `imie`
 * i `nazwisko`. Bez podziału pełnego imienia ekran ustawień rodzica pokazywał
 * puste pola, choć dane były na koncie. Te testy pilnują obu wariantów.
 */

describe('rozbijPelneImie', () => {
  it('dzieli pełne imię na imię i nazwisko', () => {
    expect(rozbijPelneImie('Jan Kowalski')).toEqual({ imie: 'Jan', nazwisko: 'Kowalski' });
  });

  it('zostawia nazwisko dwuczłonowe w całości', () => {
    expect(rozbijPelneImie('Jan Kowalski Nowak')).toEqual({
      imie: 'Jan',
      nazwisko: 'Kowalski Nowak',
    });
  });

  it('radzi sobie z samym imieniem', () => {
    expect(rozbijPelneImie('Marta')).toEqual({ imie: 'Marta', nazwisko: '' });
  });

  it('porządkuje spacje i nie tworzy pustych członów', () => {
    expect(rozbijPelneImie('  Jan   Kowalski  ')).toEqual({ imie: 'Jan', nazwisko: 'Kowalski' });
    expect(rozbijPelneImie('')).toEqual({ imie: '', nazwisko: '' });
    expect(rozbijPelneImie('   ')).toEqual({ imie: '', nazwisko: '' });
  });
});

describe('daneProfilu', () => {
  it('preferuje imię i nazwisko zapisane osobno', () => {
    expect(daneProfilu({ imie: 'Adam', nazwisko: 'Nowak', full_name: 'Ktoś Inny' })).toEqual({
      imie: 'Adam',
      nazwisko: 'Nowak',
    });
  });

  it('uzupełnia brakujące pola z pełnego imienia (konta z rejestracji)', () => {
    expect(daneProfilu({ full_name: 'Rodzic Testowy' })).toEqual({
      imie: 'Rodzic',
      nazwisko: 'Testowy',
    });
    // Ktoś zapisał w profilu samo imię — nazwisko dochodzi z rejestracji.
    expect(daneProfilu({ imie: 'Adam', full_name: 'Adam Nowak' })).toEqual({
      imie: 'Adam',
      nazwisko: 'Nowak',
    });
  });

  it('czyta też `name` od Google', () => {
    expect(daneProfilu({ name: 'Marta Zielińska' })).toEqual({
      imie: 'Marta',
      nazwisko: 'Zielińska',
    });
  });

  it('nie zgaduje imienia z nazwiska', () => {
    // Samo nazwisko w metadanych nie czyni z niego imienia — powitanie
    // „Cześć, Nowak!” byłoby gorsze niż ogólne „Cześć trenerze!”.
    expect(daneProfilu({ nazwisko: 'Nowak' })).toEqual({ imie: '', nazwisko: 'Nowak' });
  });

  it('nie wywraca się na braku danych i śmieciach', () => {
    expect(daneProfilu(null)).toEqual({ imie: '', nazwisko: '' });
    expect(daneProfilu(undefined)).toEqual({ imie: '', nazwisko: '' });
    expect(daneProfilu({})).toEqual({ imie: '', nazwisko: '' });
    expect(daneProfilu({ imie: 42, nazwisko: {}, full_name: null })).toEqual({
      imie: '',
      nazwisko: '',
    });
  });
});
