import type { SmsSegmentInfo } from '@/lib/sms/types'

// Standard GSM 03.38 basic character set + newline / carriage return.
const GSM7_BASIC_CHARS = new Set(
  "@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞ\x1BÆæßÉ !\"#¤%&'()*+,-./0123456789:;<=>?¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ`¿abcdefghijklmnopqrstuvwxyzäöñüà".split(
    '',
  ),
)

// GSM 03.38 extended table characters each occupy 2 septets (escape + codepoint).
const GSM7_EXTENDED_CHARS = new Set(['^', '{', '}', '\\', '[', '~', ']', '|', '€'])

// UniSMS restricted GSM extension symbols that force 70/67-char segmentation (max 335 chars).
const UNISMS_RESTRICTED_SYMBOLS = new Set(['^', '{', '}', '[', ']', '~', '\\', '|'])

export type UniSmsLimitAssessment = {
  charCount: number
  hasRestrictedSymbols: boolean
  hasUnsupportedNonGsm: boolean
  maxChars: number
  segments: number
  exceedsMaxChars: boolean
}

/**
 * Evaluates a full SMS payload (message + opt-out footer) against UniSMS API rules:
 * - Normal text: 1 credit up to 160 chars, 153 per concat segment, max 670 chars.
 * - Restricted symbols (^ { } [ ] ~ \ |): 1 credit up to 70 chars, 67 per concat segment, max 335 chars.
 * - Emojis / non-GSM characters are not supported by UniSMS and are stripped/converted by the API.
 */
export function assessUniSmsMessage(text: string): UniSmsLimitAssessment {
  const chars = Array.from(text)
  let hasRestrictedSymbols = false
  let hasUnsupportedNonGsm = false

  for (const ch of chars) {
    if (UNISMS_RESTRICTED_SYMBOLS.has(ch)) {
      hasRestrictedSymbols = true
    } else if (!GSM7_BASIC_CHARS.has(ch) && !GSM7_EXTENDED_CHARS.has(ch)) {
      hasUnsupportedNonGsm = true
    }
  }

  const charCount = chars.length
  const restricted = hasRestrictedSymbols || hasUnsupportedNonGsm
  const maxChars = restricted ? 335 : 670

  let segments = 0
  if (charCount > 0) {
    if (restricted) {
      segments = charCount <= 70 ? 1 : Math.ceil(charCount / 67)
    } else {
      segments = charCount <= 160 ? 1 : Math.ceil(charCount / 153)
    }
  }

  return {
    charCount,
    hasRestrictedSymbols,
    hasUnsupportedNonGsm,
    maxChars,
    segments,
    exceedsMaxChars: charCount > maxChars,
  }
}

export function calculateSmsSegments(text: string): SmsSegmentInfo {
  const chars = Array.from(text)
  let gsmUnits = 0
  let isGsm7 = true

  for (const ch of chars) {
    if (GSM7_BASIC_CHARS.has(ch)) {
      gsmUnits += 1
    } else if (GSM7_EXTENDED_CHARS.has(ch)) {
      gsmUnits += 2
    } else {
      isGsm7 = false
      break
    }
  }

  if (chars.length === 0) {
    return {
      encoding: 'gsm7',
      length: 0,
      units: 0,
      segments: 0,
      perSegmentLimit: 160,
      remainingInSegment: 160,
    }
  }

  if (isGsm7) {
    const singleLimit = 160
    const multiLimit = 153
    if (gsmUnits <= singleLimit) {
      return {
        encoding: 'gsm7',
        length: chars.length,
        units: gsmUnits,
        segments: 1,
        perSegmentLimit: singleLimit,
        remainingInSegment: singleLimit - gsmUnits,
      }
    }
    const segments = Math.ceil(gsmUnits / multiLimit)
    const remainder = gsmUnits % multiLimit
    return {
      encoding: 'gsm7',
      length: chars.length,
      units: gsmUnits,
      segments,
      perSegmentLimit: multiLimit,
      remainingInSegment: remainder === 0 ? 0 : multiLimit - remainder,
    }
  }

  const ucs2Units = text.length
  const singleLimit = 70
  const multiLimit = 67
  if (ucs2Units <= singleLimit) {
    return {
      encoding: 'ucs2',
      length: chars.length,
      units: ucs2Units,
      segments: 1,
      perSegmentLimit: singleLimit,
      remainingInSegment: singleLimit - ucs2Units,
    }
  }

  const segments = Math.ceil(ucs2Units / multiLimit)
  const remainder = ucs2Units % multiLimit
  return {
    encoding: 'ucs2',
    length: chars.length,
    units: ucs2Units,
    segments,
    perSegmentLimit: multiLimit,
    remainingInSegment: remainder === 0 ? 0 : multiLimit - remainder,
  }
}
