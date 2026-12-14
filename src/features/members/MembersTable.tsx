import { memo } from 'react'
import { MemberRow } from './MemberRow'
import { MEMBER_COLUMN_CLASSES } from './memberColumns'
import type { Member } from './member'
import { describeJoined } from './memberJoinedText'
import { WORK_PANEL_CLASSES } from '../../theme/surfaces'

const HEADER_CELL_CLASSES =
  'px-3 py-2.5 text-left font-mono text-[11px] font-medium tracking-[0.12em] text-ink-muted uppercase'

/* Auto layout on a phone: the header is out of the flow there, and a fixed
   table would size its columns from it and split the row three ways.

   Opaque, because rows scroll underneath a sticky header. On a phone the rows
   are a list, as the design draws them -- avatar, name, company, gender,
   status dot -- and the column names are there for a screen reader only. */
const HEADER_ROW_CLASSES = 'sticky top-0 bg-panel-deep-solid max-sm:sr-only'

/* No `overflow` on the wrapper: any scroll container here, hidden or auto,
   would become the sticky header's scrollport and the header would stop
   following the list. Narrow viewports drop columns instead of scrolling. */
const WRAPPER_CLASSES = WORK_PANEL_CLASSES

type MembersTableProps = {
  members: readonly Member[]
  /* Given only while the list is sorted by when people joined, so each row
     says the date it was put in order by. */
  joinDates?: ReadonlyMap<number, Date>
  rowNumberToFocus: number | undefined
  onOpenMember: (member: Member) => void
  onFocusRestored: () => void
}

const MembersTableView = ({
  members,
  joinDates,
  rowNumberToFocus,
  onOpenMember,
  onFocusRestored,
}: MembersTableProps) => (
  <div className={WRAPPER_CLASSES}>
    <table aria-label="Members" className="w-full table-auto text-sm sm:table-fixed">
      <thead className={HEADER_ROW_CLASSES}>
        <tr>
          <th
            className={`${HEADER_CELL_CLASSES} ${MEMBER_COLUMN_CLASSES.name} rounded-tl-[var(--radius-data)]`}
            scope="col"
          >
            Name
          </th>
          <th className={`${HEADER_CELL_CLASSES} ${MEMBER_COLUMN_CLASSES.title}`} scope="col">
            Title
          </th>
          <th className={`${HEADER_CELL_CLASSES} ${MEMBER_COLUMN_CLASSES.company}`} scope="col">
            Company
          </th>
          <th className={`${HEADER_CELL_CLASSES} ${MEMBER_COLUMN_CLASSES.city}`} scope="col">
            City
          </th>
          <th className={`${HEADER_CELL_CLASSES} ${MEMBER_COLUMN_CLASSES.gender}`} scope="col">
            Gender
          </th>
          <th
            className={`${HEADER_CELL_CLASSES} ${MEMBER_COLUMN_CLASSES.status} rounded-tr-[var(--radius-data)]`}
            scope="col"
          >
            Status
          </th>
        </tr>
      </thead>
      <tbody>
        {members.map((member) => (
          <MemberRow
            isFocusRequested={member.rowNumber === rowNumberToFocus}
            joinedLabel={
              joinDates === undefined ? undefined : describeJoined(joinDates.get(member.rowNumber))
            }
            key={member.rowNumber}
            member={member}
            onFocusRestored={onFocusRestored}
            onOpen={onOpenMember}
          />
        ))}
      </tbody>
    </table>
  </div>
)

/* The whole table is skipped, not only its rows: a keystroke in the search box
   re-renders the directory around it, and reconciling 787 unchanged rows is the
   work that made typing lag. The debounce decides when this list changes; this
   is what makes every render in between free. */
export const MembersTable = memo(MembersTableView)
