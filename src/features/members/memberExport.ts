import type { Member } from './member'
import type { MemberGenderFilter, MemberStatusFilter } from './memberFilters'
import type { MemberSort } from './memberSort'
import {
  EVENT_COUNT_FILTER_LABELS,
  type EventCountFilter,
} from '../eventHistory/memberEventCounts'
import { formatEventDate, toIsoDateString } from '../events/eventDate'

/* Every detail the Members tab holds about a person, plus the day they joined
   as this app dates it, in the order somebody reading the export looks for
   them: who, how to reach them, where they work, then the record. */
const EXPORT_COLUMNS: ReadonlyArray<{
  heading: string
  read: (member: Member, joinedOn: string) => string
}> = [
  { heading: 'Name', read: (member) => member.name },
  { heading: 'Email', read: (member) => member.mail },
  { heading: 'Other emails', read: (member) => member.otherEmails.join(', ') },
  { heading: 'Phone', read: (member) => member.phone ?? '' },
  { heading: 'Company', read: (member) => member.company ?? '' },
  { heading: 'Title', read: (member) => member.title ?? '' },
  { heading: 'City', read: (member) => member.city ?? '' },
  { heading: 'LinkedIn', read: (member) => member.linkedIn ?? '' },
  { heading: 'Gender', read: (member) => member.gender ?? '' },
  { heading: 'Interests', read: (member) => member.interests ?? '' },
  { heading: 'Shirt size', read: (member) => member.shirtSize ?? '' },
  { heading: 'Status', read: (member) => member.status },
  { heading: 'Removal reason', read: (member) => member.removalReason ?? '' },
  { heading: 'Informed for membership', read: (member) => member.informedForMembership ?? '' },
  { heading: 'Joined', read: (_member, joinedOn) => joinedOn },
  { heading: 'Approved at', read: (member) => member.approvedAt ?? '' },
  { heading: 'Notes', read: (member) => member.notes ?? '' },
]

/* The header, then one row per member in the order the screen shows them.
   `Joined` is written as 2026-11-23, which sorts as it reads in any locale. */
export const buildMemberExportRows = ({
  members,
  joinDates,
}: {
  members: readonly Member[]
  joinDates: ReadonlyMap<number, Date> | undefined
}): readonly (readonly string[])[] => [
  EXPORT_COLUMNS.map((column) => column.heading),
  ...members.map((member) => {
    const joinedOn = joinDates?.get(member.rowNumber)
    const joined = joinedOn === undefined ? '' : toIsoDateString(joinedOn)
    return EXPORT_COLUMNS.map((column) => column.read(member, joined))
  }),
]

const STATUS_TITLES: Readonly<Record<MemberStatusFilter, string>> = {
  Active: 'Active',
  'Ex-member': 'Ex-members',
  All: 'All statuses',
}

const GENDER_TITLES: Readonly<Record<MemberGenderFilter, string | undefined>> = {
  any: undefined,
  F: 'Women',
  M: 'Men',
  unknown: 'Gender not recorded',
}

const SORT_TITLES: Readonly<Record<MemberSort, string | undefined>> = {
  name: undefined,
  newest: 'Newest first',
  oldest: 'Oldest first',
}

const SEPARATOR = ' \u{00b7} '

/* Named for what is in it, so a Drive full of exports can be told apart:
   "PrideTech members · Active · Women · 14 Dec 2026". */
export const describeMemberExportTitle = ({
  statusFilter,
  genderFilter,
  eventCountFilter,
  searchText,
  sort,
  exportedOn,
}: {
  statusFilter: MemberStatusFilter
  genderFilter: MemberGenderFilter
  eventCountFilter: EventCountFilter
  searchText: string
  sort: MemberSort
  exportedOn: Date
}): string => {
  const search = searchText.trim()
  return [
    'PrideTech members',
    STATUS_TITLES[statusFilter],
    GENDER_TITLES[genderFilter],
    eventCountFilter === 'any' ? undefined : EVENT_COUNT_FILTER_LABELS[eventCountFilter],
    search === '' ? undefined : `"${search}"`,
    SORT_TITLES[sort],
    formatEventDate(toIsoDateString(exportedOn)),
  ]
    .filter((part) => part !== undefined)
    .join(SEPARATOR)
}
