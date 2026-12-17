import { GradidoUnit } from 'shared'
import { translateForLocale } from '../locales/localization'

export { fullName } from 'shared'

export const objectValuesToArray = (obj: Record<string, string>): string[] =>
  Object.keys(obj).map((key) => obj[key])

export const decimalSeparatorByLanguage = (a: GradidoUnit, language: string): string => {
  return a.toString(2, true).replace('.', translateForLocale(language, 'general.decimalSeparator'))
}

// Function to reset an interface by chatGPT
export function resetInterface<T extends Record<string, any>>(obj: T): T {
  // Iterate over all properties of the object
  for (const key in obj) {
    if (Object.prototype.hasOwnProperty.call(obj, key)) {
      // Set all optional properties to undefined

      obj[key] = undefined as T[Extract<keyof T, string>]
    }
  }
  return obj
}

export const ensureUrlEndsWithSlash = (url: string): string => {
  return url.endsWith('/') ? url.replace(/\/*$/, '/') : url.concat('/')
}
export function splitUrlInEndPointAndApiVersion(url: string): {
  endPoint: string
  apiVersion: string
} {
  const endPoint = url.slice(0, url.lastIndexOf('/') + 1)
  const apiVersion = url.slice(url.lastIndexOf('/') + 1, url.length)
  return { endPoint, apiVersion }
}
