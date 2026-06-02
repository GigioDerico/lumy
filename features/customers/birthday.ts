export type BirthdayParts = {
  birth_day: number | null;
  birth_month: number | null;
  birth_year: number | null;
};

type BirthdayInput = {
  birth_day?: number | null;
  birth_month?: number | null;
  birth_year?: number | null;
};

function isLeapYear(year: number): boolean {
  return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
}

function isValidBirthday(day: number, month: number, year: number | null): boolean {
  if (!Number.isInteger(day) || !Number.isInteger(month)) return false;
  if (month < 1 || month > 12 || day < 1) return false;
  if (year === null && month === 2 && day === 29) return true;

  const daysByMonth = [31, year && isLeapYear(year) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return day <= daysByMonth[month - 1];
}

/**
 * Máscara de data de nascimento. Insere as barras automaticamente
 * conforme o usuário digita, permitindo manter o teclado numérico no mobile:
 *   dd
 *   dd/mm
 *   dd/mm/aaaa
 */
export function maskBirthday(value: string): string {
  const digits = value.replace(/\D/g, "").slice(0, 8);
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
}

export function parseBirthdayInput(input: string | null | undefined): BirthdayParts | null {
  const value = (input ?? "").trim();
  if (!value) {
    return { birth_day: null, birth_month: null, birth_year: null };
  }

  const match = value.match(/^(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?$/);
  if (!match) return null;

  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = match[3] ? Number(match[3]) : null;

  if (year !== null && (year < 1900 || year > 2100)) return null;
  if (!isValidBirthday(day, month, year)) return null;

  return {
    birth_day: day,
    birth_month: month,
    birth_year: year,
  };
}

export function formatBirthday(input: BirthdayInput): string | null {
  const day = input.birth_day ?? null;
  const month = input.birth_month ?? null;

  if (day === null || month === null) return null;

  const formatted = `${String(day).padStart(2, "0")}/${String(month).padStart(2, "0")}`;
  return input.birth_year ? `${formatted}/${input.birth_year}` : formatted;
}

export function getBirthdayOccurrence(
  input: { birth_day: number; birth_month: number },
  year: number
): Date {
  const day = input.birth_day === 29 && input.birth_month === 2 && !isLeapYear(year)
    ? 28
    : input.birth_day;

  return new Date(Date.UTC(year, input.birth_month - 1, day));
}
