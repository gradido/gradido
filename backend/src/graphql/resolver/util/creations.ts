import { OpenCreation } from '@model/OpenCreation'
import { ContributionsSelect, contributionsRepro } from 'database'
import { getLogger } from 'log4js'
import { GradidoUnit, getCreationDates } from 'shared'
import { LOG4JS_BASE_CATEGORY_NAME } from '@/config/const'
import { LogError } from '@/server/LogError'

const logger = getLogger(`${LOG4JS_BASE_CATEGORY_NAME}.graphql.resolver.util.creations`)

export const validateContribution = (
  creations: GradidoUnit[],
  amount: GradidoUnit,
  creationDate: Date,
  timezoneOffset: number,
): void => {
  logger.trace('isContributionValid: ', creations, amount, creationDate)
  const index = getCreationIndex(creationDate, timezoneOffset)

  if (index < 0) {
    throw new LogError('No information for available creations for the given date', creationDate)
  }

  if (amount.comparedTo(creations[index]) > 0) {
    throw new LogError(
      'The amount to be created exceeds the amount still available for this month',
      amount,
      creations[index],
    )
  }
}

// with the year: openCreationSums counts the same month of another year in none of the three
const getCreationIndex = (creationDate: Date, timezoneOffset: number): number => {
  return getCreationDates(timezoneOffset).findIndex(
    (openMonth) =>
      openMonth.getFullYear() === creationDate.getFullYear() &&
      openMonth.getMonth() === creationDate.getMonth(),
  )
}

export const isStartEndDateValid = (
  startDate: string | null | undefined,
  endDate: string | null | undefined,
): void => {
  if (!startDate) {
    throw new LogError('A Start-Date must be set')
  }

  if (!endDate) {
    throw new LogError('An End-Date must be set')
  }

  // check if endDate is before startDate
  if (new Date(endDate).getTime() - new Date(startDate).getTime() < 0) {
    throw new LogError(`The value of validFrom must before or equals the validTo`)
  }
}

export const updateCreations = (
  creations: GradidoUnit[],
  contribution: Pick<ContributionsSelect, 'amount' | 'contributionDate'>,
  timezoneOffset: number,
): GradidoUnit[] => {
  const index = getCreationIndex(contribution.contributionDate, timezoneOffset)

  if (index < 0) {
    throw new LogError('You cannot create GDD for a month older than the last three months')
  }

  creations[index] = creations[index].add(contribution.amount)
  return creations
}

export const isValidDateString = (dateString: string): boolean => {
  return new Date(dateString).toString() !== 'Invalid Date'
}

export const getOpenCreations = async (
  userId: number,
  timezoneOffset: number,
): Promise<OpenCreation[]> => {
  const creations = await contributionsRepro().openCreationSums(userId, timezoneOffset)
  const creationDates = getCreationDates(timezoneOffset)
  return creationDates.map((date, index) => {
    return {
      month: date.getMonth(),
      year: date.getFullYear(),

      amount: creations[index],
    }
  })
}
