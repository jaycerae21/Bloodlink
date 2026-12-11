import { describe, expect, it } from 'vitest'
import {
  isValidSmsPhoneNumber,
  maskPhoneNumber,
  normalizeSmsPhoneNumber,
  toPhilippinesLocal09,
} from '@/lib/phone'

describe('normalizeSmsPhoneNumber', () => {
  it('normalizes 09XXXXXXXXX Philippine numbers to +63', () => {
    expect(normalizeSmsPhoneNumber('09171234567')).toBe('+639171234567')
    expect(normalizeSmsPhoneNumber(' 0917-123-4567 ')).toBe('+639171234567')
  })

  it('normalizes 9XXXXXXXXX and 639XXXXXXXXX numbers to +63', () => {
    expect(normalizeSmsPhoneNumber('9171234567')).toBe('+639171234567')
    expect(normalizeSmsPhoneNumber('639171234567')).toBe('+639171234567')
  })

  it('accepts valid international E.164 numbers starting with +', () => {
    expect(normalizeSmsPhoneNumber('+14155552671')).toBe('+14155552671')
  })

  it('rejects invalid or empty phone strings', () => {
    expect(normalizeSmsPhoneNumber('')).toBeNull()
    expect(normalizeSmsPhoneNumber('12345')).toBeNull()
    expect(normalizeSmsPhoneNumber('08171234567')).toBeNull()
    expect(isValidSmsPhoneNumber('invalid')).toBe(false)
    expect(isValidSmsPhoneNumber('09171234567')).toBe(true)
  })

  it('converts Philippine E.164 to local 09 format and masks numbers for logs', () => {
    expect(toPhilippinesLocal09('+639171234567')).toBe('09171234567')
    expect(toPhilippinesLocal09('09171234567')).toBe('09171234567')
    expect(toPhilippinesLocal09('invalid')).toBeNull()
    expect(maskPhoneNumber('+639171234567')).toBe('+639****567')
    expect(maskPhoneNumber('')).toBe('—')
  })
})
