import { describe, expect, it } from 'vitest'
import { sortMembers } from './memberSort'
import { buildMember } from '../../testing/memberFactory'

const ada = buildMember({ rowNumber: 2, name: 'Ada' })
const ben = buildMember({ rowNumber: 3, name: 'Ben' })
const cal = buildMember({ rowNumber: 4, name: 'Cal' })
const dee = buildMember({ rowNumber: 5, name: 'Dee' })

const joinDates = new Map([
  [ben.rowNumber, new Date(2025, 0, 1)],
  [cal.rowNumber, new Date(2024, 5, 1)],
  [dee.rowNumber, new Date(2025, 0, 1)],
])

const names = (members: ReturnType<typeof sortMembers>) => members.map((member) => member.name)

describe('sortMembers', () => {
  it('should leave the name order alone when sorting by name', () => {
    expect(names(sortMembers({ members: [ada, ben, cal, dee], sort: 'name', joinDates }))).toEqual([
      'Ada',
      'Ben',
      'Cal',
      'Dee',
    ])
  })

  it('should put the newest first, the same day in name order, and the undated last', () => {
    expect(names(sortMembers({ members: [ada, ben, cal, dee], sort: 'newest', joinDates }))).toEqual([
      'Ben',
      'Dee',
      'Cal',
      'Ada',
    ])
  })

  it('should put the oldest first and still the undated last', () => {
    expect(names(sortMembers({ members: [ada, ben, cal, dee], sort: 'oldest', joinDates }))).toEqual([
      'Cal',
      'Ben',
      'Dee',
      'Ada',
    ])
  })

  it('should keep the name order while the join dates are not known yet', () => {
    expect(
      names(sortMembers({ members: [ada, ben, cal], sort: 'newest', joinDates: undefined })),
    ).toEqual(['Ada', 'Ben', 'Cal'])
  })
})
