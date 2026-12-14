import type { Member } from './member'

export const MEMBER_SORTS = ['name', 'newest', 'oldest'] as const

export type MemberSort = (typeof MEMBER_SORTS)[number]

/* By when they joined, either way round, with the members nobody can date at
   the end both ways: they are the exception, and putting them first under
   "Oldest" would claim they are the community's founders. Members who joined
   the same day, and the undated ones, keep the name order they arrive in. */
export const sortMembers = ({
  members,
  sort,
  joinDates,
}: {
  members: readonly Member[]
  sort: MemberSort
  joinDates: ReadonlyMap<number, Date> | undefined
}): readonly Member[] => {
  if (sort === 'name' || joinDates === undefined) {
    return members
  }
  const direction = sort === 'newest' ? -1 : 1
  return members.toSorted((earlier, later) => {
    const earlierDate = joinDates.get(earlier.rowNumber)
    const laterDate = joinDates.get(later.rowNumber)
    if (earlierDate === undefined || laterDate === undefined) {
      return earlierDate === laterDate ? 0 : earlierDate === undefined ? 1 : -1
    }
    return direction * (earlierDate.getTime() - laterDate.getTime())
  })
}
