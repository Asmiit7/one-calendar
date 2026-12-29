declare module 'bikram-sambat' {
  export interface BikramSambatDate {
    year: number;
    month: number;
    day: number;
  }

  /**
   * Converts a zero-padded ISO Gregorian date ("YYYY-MM-DD") to Bikram Sambat.
   */
  export function toBik(isoStr: string): BikramSambatDate;

  /**
   * Converts a Bikram Sambat date (year, month, day) to Gregorian.
   */
  export function toGreg(year: number, month: number, day: number): BikramSambatDate;

  /**
   * Returns the number of days in the given Bikram Sambat month (29..32).
   */
  export function daysInMonth(year: number, month: number): number;
}
