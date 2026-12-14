import { describe, expect, it } from 'vitest'
import { buildMemberJoinDates } from './memberJoinDates'
import type { Lead } from '../applications/lead'
import { buildMember } from '../../testing/memberFactory'

const lead = (email: string, timestamp: string): Lead => ({
  rowNumber: 2,
  timestamp,
  name: undefined,
  jobTitle: undefined,
  company: undefined,
  linkedIn: undefined,
  email,
  phone: undefined,
  city: undefined,
  interests: undefined,
  status: 'pending',
})

describe('buildMemberJoinDates', () => {
  it('should take Approved at where the sheet has one', () => {
    const dana = buildMember({ rowNumber: 2, mail: 'dana@example.com', approvedAt: '2026-11-23' })

    const dates = buildMemberJoinDates({
      members: [dana],
      leads: [lead('dana@example.com', '3/8/2025 14:25:20')],
    })

    expect(dates.get(2)).toEqual(new Date(2026, 10, 23))
  })

  it('should otherwise take the earliest application under any of their addresses', () => {
    const dana = buildMember({ rowNumber: 2, mail: 'dana@work.example.com', otherEmails: ['dana@home.example.com'] })

    const dates = buildMemberJoinDates({
      members: [dana],
      leads: [
        lead('dana@work.example.com', '6/1/2025 10:00:00'),
        lead('Dana@Home.example.com', '3/8/2025 14:25:20'),
      ],
    })

    expect(dates.get(2)).toEqual(new Date(2025, 2, 8))
  })

  it('should leave out a member with neither, rather than date them today', () => {
    const dates = buildMemberJoinDates({
      members: [buildMember({ rowNumber: 2, mail: 'nobody@example.com' })],
      leads: [],
    })

    expect(dates.has(2)).toBe(false)
  })
})
