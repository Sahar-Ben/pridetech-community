import { MembersDirectory } from './MembersDirectory'
import { MemberEventHistoryPanel } from '../eventHistory/MemberEventHistoryPanel'
import {
  useCommunityEventHistory,
  type CommunityEventHistoryResource,
} from '../eventHistory/useCommunityEventHistory'
import type { EventCountFilter } from '../eventHistory/memberEventCounts'
import type { ResponseSheetAccess } from '../events/responseSheetAccess'
import type { Member } from './member'
import { useMemberJoinDates } from './useMemberJoinDates'
import { useMemberSave, type SaveMember } from './useMemberSave'
import { useMembers } from './useMembers'
import { SectionErrorNotice } from '../../app/SectionErrorNotice'
import type { SheetsClient } from '../../sheets/sheetsClient'
import { isExpiredSessionError } from '../../sheets/sheetsRequestError'

const EXPORT_SHEET_TITLE = 'Members'

/* Rendered once the Members tab has been read, so the join dates can be
   worked out against the members it holds. */
const LoadedMembersDirectory = ({
  members,
  sheetsClient,
  onSessionExpired,
  onSaveMember,
  eventHistory,
  initialEventCountFilter,
}: {
  members: readonly Member[]
  sheetsClient: SheetsClient
  onSessionExpired: () => void
  onSaveMember: SaveMember
  eventHistory: CommunityEventHistoryResource
  initialEventCountFilter: EventCountFilter | undefined
}) => {
  const joinDates = useMemberJoinDates({ sheetsClient, members, onSessionExpired })

  const exportToSheet = async ({
    title,
    rows,
  }: {
    title: string
    rows: readonly (readonly string[])[]
  }) => {
    try {
      return await sheetsClient.createSpreadsheet({ title, sheetTitle: EXPORT_SHEET_TITLE, rows })
    } catch (error: unknown) {
      if (isExpiredSessionError(error)) {
        onSessionExpired()
      }
      throw error
    }
  }

  return (
    <MembersDirectory
      eventHistory={eventHistory}
      initialEventCountFilter={initialEventCountFilter}
      joinDates={joinDates}
      members={members}
      onExportToSheet={exportToSheet}
      onSaveMember={onSaveMember}
      renderEventHistory={(member) => (
        <MemberEventHistoryPanel members={members} member={member} resource={eventHistory} />
      )}
    />
  )
}

type MembersSectionProps = {
  sheetsClient: SheetsClient
  responseSheetAccess: ResponseSheetAccess
  onSessionExpired: () => void
  /* The workspace's read of every event, shared with the Overview so moving
     between the two reads the sheets once. Without one this screen keeps its
     own, which reads nothing until it is asked. */
  eventHistory?: CommunityEventHistoryResource
  /* Opened from the Overview's events chart: the directory starts on active
     members filtered to that band. */
  initialEventCountFilter?: EventCountFilter
}

export const MembersSection = ({
  sheetsClient,
  responseSheetAccess,
  onSessionExpired,
  eventHistory: sharedEventHistory,
  initialEventCountFilter,
}: MembersSectionProps) => {
  const { state, reload, replaceLoadedMember } = useMembers({ sheetsClient, onSessionExpired })
  const saveMember = useMemberSave({
    sheetsClient,
    onSessionExpired,
    onSaved: replaceLoadedMember,
  })
  const ownEventHistory = useCommunityEventHistory({
    sheetsClient,
    access: responseSheetAccess,
    onSessionExpired,
  })
  const eventHistory = sharedEventHistory ?? ownEventHistory

  if (state.status === 'loading') {
    return (
      <p
        className="mx-auto w-full max-w-4xl px-4 py-10 text-on-brand"
        role="status"
      >
        Reading the community from the Members tab...
      </p>
    )
  }

  if (state.status === 'failed') {
    return <SectionErrorNotice message={state.message} onRetry={reload} />
  }

  return (
    <LoadedMembersDirectory
      eventHistory={eventHistory}
      initialEventCountFilter={initialEventCountFilter}
      members={state.members}
      onSaveMember={saveMember}
      onSessionExpired={onSessionExpired}
      sheetsClient={sheetsClient}
    />
  )
}
