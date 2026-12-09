import { describe, expect, it } from 'vitest'
import {
  buildDonorSearchPlan,
  escapeSqlLike,
  matchesDonorSearch,
  normalizeBloodTypeQuery,
  parseInitialsQuery,
} from '@/lib/donor-search'

const sampleDonors = [
  {
    id: '1',
    full_name: 'Juan Dela Cruz',
    blood_type: 'A+',
    barangay: 'Tankulan',
    contact_number: '09171234567',
  },
  {
    id: '2',
    full_name: 'Maria Santos',
    blood_type: 'AB+',
    barangay: 'Alae',
    contact_number: '09181112222',
  },
  {
    id: '3',
    full_name: 'Jose Diaz',
    blood_type: 'O-',
    barangay: 'Damilag',
    contact_number: '09193334444',
  },
  {
    id: '4',
    full_name: 'Ana Reyes',
    blood_type: 'O+',
    barangay: 'San Miguel',
    contact_number: '09205556666',
  },
]

describe('donor-search normalization', () => {
  it('normalizes blood type expressions without stealing single-letter initial queries', () => {
    expect(normalizeBloodTypeQuery('o positive')).toBe('O+')
    expect(normalizeBloodTypeQuery('O+')).toBe('O+')
    expect(normalizeBloodTypeQuery('ab neg')).toBe('AB-')
    expect(normalizeBloodTypeQuery('type a negative')).toBe('A-')
    expect(normalizeBloodTypeQuery('a pos')).toBe('A+')
    expect(normalizeBloodTypeQuery('A')).toBeNull()
    expect(normalizeBloodTypeQuery('O')).toBeNull()
  })

  it('keeps pure blood type queries exact so A+ does not return AB+', () => {
    const plan = buildDonorSearchPlan('A+')
    expect(plan.kind).toBe('blood_type')
    const matched = sampleDonors.filter((d) => matchesDonorSearch(d, plan))
    expect(matched.map((d) => d.full_name)).toEqual(['Juan Dela Cruz'])
  })

  it('matches first/last initials and dotted initials', () => {
    expect(parseInitialsQuery('J.D.').initials).toEqual(['j', 'd'])
    expect(parseInitialsQuery('JD').initials).toEqual(['j', 'd'])
    expect(parseInitialsQuery('J').singleLetter).toBe('j')

    const jdPlan = buildDonorSearchPlan('J.D.')
    const jdMatches = sampleDonors.filter((d) => matchesDonorSearch(d, jdPlan))
    expect(jdMatches.map((d) => d.full_name)).toEqual([
      'Juan Dela Cruz',
      'Jose Diaz',
    ])

    const jcPlan = buildDonorSearchPlan('JC')
    const jcMatches = sampleDonors.filter((d) => matchesDonorSearch(d, jcPlan))
    expect(jcMatches.map((d) => d.full_name)).toEqual(['Juan Dela Cruz'])

    const singlePlan = buildDonorSearchPlan('M')
    const singleMatches = sampleDonors.filter((d) =>
      matchesDonorSearch(d, singlePlan),
    )
    expect(singleMatches.map((d) => d.full_name)).toEqual(['Maria Santos'])
  })

  it('supports partial name, multi-word name, barangay, and contact search', () => {
    const namePlan = buildDonorSearchPlan('juan')
    expect(
      sampleDonors.filter((d) => matchesDonorSearch(d, namePlan)).length,
    ).toBe(1)

    const multiPlan = buildDonorSearchPlan('juan cruz')
    expect(
      sampleDonors.filter((d) => matchesDonorSearch(d, multiPlan)).length,
    ).toBe(1)

    const brgyPlan = buildDonorSearchPlan('tankulan')
    expect(
      sampleDonors.filter((d) => matchesDonorSearch(d, brgyPlan)).length,
    ).toBe(1)

    const phonePlan = buildDonorSearchPlan('0919333')
    expect(
      sampleDonors.filter((d) => matchesDonorSearch(d, phonePlan)).length,
    ).toBe(1)
  })

  it('escapes SQL LIKE wildcards safely', () => {
    expect(escapeSqlLike('100%_test\\name')).toBe('100\\%\\_test\\\\name')
    const wildcardPlan = buildDonorSearchPlan('%')
    expect(
      sampleDonors.filter((d) => matchesDonorSearch(d, wildcardPlan)),
    ).toEqual([])
  })
})
