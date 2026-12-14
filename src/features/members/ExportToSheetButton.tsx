import { useState } from 'react'
import { describeError } from '../../errors/describeError'
import type { CreatedSpreadsheet } from '../../sheets/sheetsClient'
import { SECONDARY_BUTTON_CLASSES } from '../../theme/controls'

const BUTTON_CLASSES = `${SECONDARY_BUTTON_CLASSES} min-h-11 px-4 text-sm`

const LINK_CLASSES =
  'font-semibold text-accent underline underline-offset-2 wrap-anywhere hover:text-accent-solid-hover'

const EXPORT_FAILED_MESSAGE = 'The sheet could not be made. Try again.'

type ExportState =
  | { kind: 'idle' }
  | { kind: 'exporting' }
  | { kind: 'done'; title: string; url: string }
  | { kind: 'failed'; message: string }

type ExportToSheetButtonProps = {
  memberCount: number
  /* Makes the spreadsheet of exactly the members on screen and says where it
     is. Absent while something it needs is still being read. */
  onExport: (() => Promise<{ title: string; created: CreatedSpreadsheet }>) | undefined
}

/* A new spreadsheet in the organiser's own Drive, never a change to the
   Dashboard. The link is shown rather than opened: a window opened after a
   write has finished is one a phone's browser blocks as a pop-up. */
export const ExportToSheetButton = ({ memberCount, onExport }: ExportToSheetButtonProps) => {
  const [state, setState] = useState<ExportState>({ kind: 'idle' })

  const exportMembers = async () => {
    if (onExport === undefined) {
      return
    }
    setState({ kind: 'exporting' })
    try {
      const { title, created } = await onExport()
      setState({ kind: 'done', title, url: created.url })
    } catch (error: unknown) {
      setState({ kind: 'failed', message: describeError({ error, fallback: EXPORT_FAILED_MESSAGE }) })
    }
  }

  const members = `${memberCount} ${memberCount === 1 ? 'member' : 'members'}`

  return (
    <div className="flex flex-col gap-1.5">
      <button
        className={`self-start ${BUTTON_CLASSES}`}
        disabled={memberCount === 0 || onExport === undefined || state.kind === 'exporting'}
        onClick={() => {
          void exportMembers()
        }}
        type="button"
      >
        {state.kind === 'exporting'
          ? 'Making the sheet\u{2026}'
          : onExport === undefined
            ? 'Export to Google Sheets (reading join dates\u{2026})'
            : `Export ${members} to Google Sheets`}
      </button>
      <div aria-live="polite" className="text-xs text-ink-muted">
        {state.kind === 'done' && (
          <p>
            Saved to your Google Drive:{' '}
            <a className={LINK_CLASSES} href={state.url} rel="noreferrer" target="_blank">
              {state.title}
            </a>
          </p>
        )}
        {state.kind === 'failed' && <p className="text-danger-ink">{state.message}</p>}
      </div>
    </div>
  )
}
