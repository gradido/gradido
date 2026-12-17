import { getFirstDayOfPreviousNMonth } from '../util'

export const getCreationMonths = (timezoneOffset: number): number[] => {
  return getCreationDates(timezoneOffset).map((date) => date.getMonth() + 1)
}

export const getCreationDates = (timezoneOffset: number): Date[] => {
  const clientNow = new Date()
  clientNow.setTime(clientNow.getTime() - timezoneOffset * 60 * 1000)
  return [
    getFirstDayOfPreviousNMonth(clientNow, 2),
    getFirstDayOfPreviousNMonth(clientNow, 1),
    clientNow,
  ]
}
