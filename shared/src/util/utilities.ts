import { promisify } from 'node:util'

export const fullName = (firstName: string, lastName: string): string =>
  [firstName, lastName].filter(Boolean).join(' ')

export const delay = promisify(setTimeout)

/**
 * Calculates the date representing the first day of the month, a specified number of months prior to a given date.
 *
 * This function was created to address an issue with using `Date.prototype.setMonth`.
 * When calculating previous months, `setMonth` can produce incorrect results at the end of months.
 * For example, subtracting 3 months from May 31st using `setMonth` would result in March instead of February.
 * This function ensures the correct month is calculated by setting the day to the 1st before performing the month subtraction.
 *
 * @param {Date} startDate - The starting date from which to calculate the previous months.
 * @param {number} monthsAgo - The number of months to go back from the startDate.
 * @returns {Date} A new Date object set to the first day of the month, `monthsAgo` months before the `startDate`.
 *
 * @example
 * // Calculate the date for the first day of the month, 3 months prior to March 15, 2024
 * const date = getFirstDayOfPreviousNMonth(new Date(2024, 4, 31), 3);
 * console.log(date); // Output: Fri Feb 01 2024 00:00:00 GMT+0000 (Coordinated Universal Time)
 */
export const getFirstDayOfPreviousNMonth = (startDate: Date, monthsAgo: number): Date =>
  new Date(startDate.getFullYear(), startDate.getMonth() - monthsAgo, 1)
