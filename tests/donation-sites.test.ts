import { describe, expect, it } from 'vitest'
import { DONATION_SITES } from '@/app/donation-sites'

describe('donation sites constant', () => {
  it('contains exactly the 3 Manolo Fortich donation venues with valid bounds', () => {
    expect(DONATION_SITES).toHaveLength(3)
    expect(DONATION_SITES.map((s) => s.id)).toEqual([
      'mho',
      'tankulan-court',
      'nbsc',
    ])

    for (const site of DONATION_SITES) {
      expect(site.name.length).toBeGreaterThan(3)
      expect(site.address).toContain('Manolo Fortich')
      expect(site.lat).toBeGreaterThan(8.2)
      expect(site.lat).toBeLessThan(8.5)
      expect(site.lng).toBeGreaterThan(124.6)
      expect(site.lng).toBeLessThan(125.1)
      expect(site.hours).toBeNull()
    }
  })
})
