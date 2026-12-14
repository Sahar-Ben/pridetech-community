import { useEffect, useRef, useState } from 'react'
import type { Member } from './member'
import { buildMemberJoinDates } from './memberJoinDates'
import { parseLeads } from '../applications/parseLeads'
import { LEADS_RANGE, LEADS_TAB_NAME } from '../applications/sheetTabs'
import { describeError } from '../../errors/describeError'
import { readTabRows } from '../../sheets/readTabRows'
import type { SheetsClient } from '../../sheets/sheetsClient'
import { isExpiredSessionError } from '../../sheets/sheetsRequestError'

export type MemberJoinDatesState =
  | { status: 'loading' }
  | { status: 'ready'; joinDates: ReadonlyMap<number, Date> }
  | { status: 'failed'; message: string }

/* The Leads tab, read the way the Overview reads it, so coming from the
   Overview it is answered from the short display cache rather than a second
   read of a thousand applications (readCache.ts). The directory is whole
   without it: only sorting by date joined, and the Joined column of an
   export, wait for it. */
export const useMemberJoinDates = ({
  sheetsClient,
  members,
  onSessionExpired,
}: {
  sheetsClient: SheetsClient
  members: readonly Member[]
  onSessionExpired: () => void
}): MemberJoinDatesState => {
  const [state, setState] = useState<MemberJoinDatesState>({ status: 'loading' })
  const onSessionExpiredRef = useRef(onSessionExpired)

  useEffect(() => {
    onSessionExpiredRef.current = onSessionExpired
  }, [onSessionExpired])

  useEffect(() => {
    let isCurrent = true
    readTabRows({ sheetsClient, range: LEADS_RANGE, tabName: LEADS_TAB_NAME })
      .then((rows) => {
        if (isCurrent) {
          const { leads } = parseLeads({ rows })
          setState({ status: 'ready', joinDates: buildMemberJoinDates({ members, leads }) })
        }
      })
      .catch((error: unknown) => {
        if (!isCurrent) {
          return
        }
        if (isExpiredSessionError(error)) {
          onSessionExpiredRef.current()
          return
        }
        setState({
          status: 'failed',
          message: describeError({ error, fallback: 'The Leads tab could not be read.' }),
        })
      })
    return () => {
      isCurrent = false
    }
  }, [members, sheetsClient])

  return state
}
