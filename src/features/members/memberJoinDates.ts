import { listMemberEmails, type Member } from './member'
import type { Lead } from '../applications/lead'
import { buildEarliestApplicationIndex } from '../overview/applicationDates'
import { toApplicationDate } from '../overview/applicationTimestamp'
import { toEmailKey } from '../../sheets/emailKey'

/* When each member joined, by row number: their `Approved at` where the sheet
   has one, and otherwise their earliest application on the Leads tab under any
   of their addresses, the way the Overview dates "Time in the community"
   (tenureDistribution.ts). `Approved at` is blank for everybody approved before
   the app, so for them the application is the only date there is. A member
   added to the sheet by hand, with neither, is absent: their join date is
   unknown, not today. */
export const buildMemberJoinDates = ({
  members,
  leads,
}: {
  members: readonly Member[]
  leads: readonly Lead[]
}): ReadonlyMap<number, Date> => {
  const earliestApplicationByEmail = buildEarliestApplicationIndex(leads)
  const joinDates = new Map<number, Date>()
  members.forEach((member) => {
    const approvedAt = toApplicationDate(member.approvedAt)
    if (approvedAt !== undefined) {
      joinDates.set(member.rowNumber, approvedAt)
      return
    }
    const appliedAt = listMemberEmails(member)
      .map((email) => earliestApplicationByEmail.get(toEmailKey(email)))
      .reduce<Date | undefined>(
        (earliest, date) =>
          date === undefined || (earliest !== undefined && earliest <= date) ? earliest : date,
        undefined,
      )
    if (appliedAt !== undefined) {
      joinDates.set(member.rowNumber, appliedAt)
    }
  })
  return joinDates
}
