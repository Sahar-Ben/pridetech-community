import { formatEventDate, toIsoDateString } from '../events/eventDate'

/* Spelled out, so 8/3 is never read as the wrong month. */
export const describeJoined = (joinedOn: Date | undefined): string =>
  joinedOn === undefined ? 'Join date unknown' : `Joined ${formatEventDate(toIsoDateString(joinedOn))}`
