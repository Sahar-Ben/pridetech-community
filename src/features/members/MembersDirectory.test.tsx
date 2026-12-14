import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { buildEvent, buildRegistrant } from '../../testing/eventFactory'
import { buildMember } from '../../testing/memberFactory'
import { MembersDirectory } from './MembersDirectory'
import type { MemberJoinDatesState } from './useMemberJoinDates'
import type {
  CommunityEventHistoryResource,
  CommunityEventHistoryState,
} from '../eventHistory/useCommunityEventHistory'

const NO_JOIN_DATES: MemberJoinDatesState = { status: 'ready', joinDates: new Map() }

const createdSheet = () =>
  vi.fn().mockResolvedValue({
    spreadsheetId: 'export-1',
    url: 'https://docs.google.com/spreadsheets/d/export-1/edit',
  })

const dana = buildMember({
  rowNumber: 2,
  name: 'Dana Sorkin',
  mail: 'dana.sorkin@example.com',
  company: 'Ridgeway Systems',
  title: 'Site Reliability Engineer',
  city: 'Tel Aviv',
  gender: 'F',
})

const tomer = buildMember({
  rowNumber: 3,
  name: 'Tomer Reznik',
  mail: 'tomer.reznik@example.com',
  company: 'Palewood Analytics',
  gender: 'M',
})

const sparse = buildMember({ rowNumber: 4, name: 'Roni Halperin', mail: 'roni@example.com' })

const formerMember = buildMember({
  rowNumber: 5,
  name: 'Gaya Ronen',
  mail: 'gaya.ronen@example.com',
  status: 'Ex-member',
  removalReason: 'Moved abroad',
})

const everyone = [dana, tomer, sparse, formerMember]

const IDLE_HISTORY: CommunityEventHistoryState = { status: 'idle' }

const eventHistoryIn = (state: CommunityEventHistoryState): CommunityEventHistoryResource => ({
  state,
  request: vi.fn(),
  reload: vi.fn(),
})

/* Dana has been to two events and Tomer to one; Roni to none. Gaya is an
   ex-member, off the default Active list. */
const HISTORY_READ: CommunityEventHistoryState = {
  status: 'ready',
  history: {
    events: [
      buildEvent({ id: 'play', date: '2026-05-01' }),
      buildEvent({ id: 'tiktok', date: '2026-06-01' }),
    ],
    registrants: [
      buildRegistrant({ id: 'a', eventId: 'play', email: 'dana.sorkin@example.com' }),
      buildRegistrant({ id: 'b', eventId: 'tiktok', email: 'dana.sorkin@example.com' }),
      buildRegistrant({ id: 'c', eventId: 'tiktok', email: 'tomer.reznik@example.com' }),
    ],
    unreadSheets: [],
  },
}

const renderDirectory = (
  onSaveMember = vi.fn().mockResolvedValue(undefined),
  eventHistory = eventHistoryIn(IDLE_HISTORY),
  joinDates: MemberJoinDatesState = NO_JOIN_DATES,
  onExportToSheet = createdSheet(),
) => {
  render(
    <MembersDirectory
      eventHistory={eventHistory}
      joinDates={joinDates}
      members={everyone}
      onExportToSheet={onExportToSheet}
      onSaveMember={onSaveMember}
      renderEventHistory={(member) => <p>History of {member.name}</p>}
    />,
  )
  return onSaveMember
}

const eventChips = () => within(screen.getByRole('group', { name: 'Events attended' }))

const listedNames = (): readonly string[] =>
  within(screen.getByRole('table', { name: /members/i }))
    .getAllByRole('row')
    .slice(1)
    .map((row) => within(row).getAllByRole('button')[0]?.textContent ?? '')

const searchBox = () => screen.getByRole('searchbox', { name: /search/i })

/* The search is debounced, so the table follows the typing rather than keeping
   up with it. */
const waitForNames = async (names: readonly string[]): Promise<void> => {
  await waitFor(() => {
    expect(listedNames()).toEqual(names)
  })
}

describe('MembersDirectory', () => {
  it('should list the active members in a table', () => {
    renderDirectory()

    expect(listedNames()).toEqual(['Dana Sorkin', 'Tomer Reznik', 'Roni Halperin'])
  })

  it('should leave ex-members out until they are asked for', () => {
    renderDirectory()

    expect(screen.queryByText('Gaya Ronen')).not.toBeInTheDocument()
  })

  it('should show how many members there are and how many are active', () => {
    renderDirectory()

    expect(screen.getByText(/4 members/)).toBeInTheDocument()
    expect(screen.getByText(/3 active/)).toBeInTheDocument()
  })

  it('should report the share of women among active members', () => {
    renderDirectory()

    expect(screen.getByText(/34% women/)).toBeInTheDocument()
  })

  it('should report the share of active members whose gender was never filled in', () => {
    renderDirectory()

    expect(screen.getByText(/33% not recorded/)).toBeInTheDocument()
  })

  it('should narrow the table to the matching company as the user types', async () => {
    renderDirectory()

    await userEvent.type(searchBox(), 'Palewood')

    await waitForNames(['Tomer Reznik'])
  })

  it('should narrow the table by email', async () => {
    renderDirectory()

    await userEvent.type(searchBox(), 'roni@example.com')

    await waitForNames(['Roni Halperin'])
  })

  it('should keep every keystroke in the search box while the table catches up', async () => {
    renderDirectory()

    await userEvent.type(searchBox(), 'Palewood')

    expect(searchBox()).toHaveValue('Palewood')
  })

  it('should list everyone again once the search box is cleared', async () => {
    renderDirectory()

    await userEvent.type(searchBox(), 'Palewood')
    await userEvent.clear(searchBox())

    await waitForNames(['Dana Sorkin', 'Tomer Reznik', 'Roni Halperin'])
  })

  it('should say nobody matched rather than showing an empty table', async () => {
    renderDirectory()

    await userEvent.type(searchBox(), 'nobody-by-this-name')

    expect(await screen.findByText(/no members match/i)).toBeInTheDocument()
    expect(screen.queryByRole('table', { name: /members/i })).not.toBeInTheDocument()
  })

  it('should list only ex-members when the status filter asks for them', async () => {
    renderDirectory()

    await userEvent.click(within(screen.getByRole('group', { name: 'Status' })).getByRole('button', { name: 'Ex-members' }))

    expect(listedNames()).toEqual(['Gaya Ronen'])
  })

  it('should list everyone when the status filter is set to All', async () => {
    renderDirectory()

    await userEvent.click(within(screen.getByRole('group', { name: 'Status' })).getByRole('button', { name: 'All' }))

    expect(listedNames()).toEqual([
      'Dana Sorkin',
      'Tomer Reznik',
      'Roni Halperin',
      'Gaya Ronen',
    ])
  })

  it('should open a member detail when the row is activated from the keyboard', async () => {
    renderDirectory()

    screen.getByRole('button', { name: 'Dana Sorkin' }).focus()
    await userEvent.keyboard('{Enter}')

    expect(screen.getByRole('heading', { name: 'Dana Sorkin' })).toBeInTheDocument()
    expect(screen.queryByRole('table', { name: /members/i })).not.toBeInTheDocument()
  })

  it('should open a member detail when the row is clicked', async () => {
    renderDirectory()

    await userEvent.click(screen.getByRole('button', { name: 'Tomer Reznik' }))

    expect(screen.getByRole('heading', { name: 'Tomer Reznik' })).toBeInTheDocument()
  })

  it('should open the detail of a member whose optional fields are all empty', async () => {
    renderDirectory()

    await userEvent.click(screen.getByRole('button', { name: 'Roni Halperin' }))

    expect(screen.getByRole('heading', { name: 'Roni Halperin' })).toBeInTheDocument()
    expect(screen.getAllByText('Not recorded').length).toBeGreaterThan(0)
  })

  it('should show the removal reason when an ex-member detail is opened', async () => {
    renderDirectory()

    await userEvent.click(within(screen.getByRole('group', { name: 'Status' })).getByRole('button', { name: 'Ex-members' }))
    await userEvent.click(screen.getByRole('button', { name: 'Gaya Ronen' }))

    expect(screen.getByText('Moved abroad')).toBeInTheDocument()
  })

  it('should return to the table when the detail is dismissed', async () => {
    renderDirectory()

    await userEvent.click(screen.getByRole('button', { name: 'Dana Sorkin' }))
    await userEvent.keyboard('{Escape}')

    expect(screen.getByRole('table', { name: /members/i })).toBeInTheDocument()
  })

  it('should put focus back on the row it came from when the detail is dismissed', async () => {
    renderDirectory()

    await userEvent.click(screen.getByRole('button', { name: 'Dana Sorkin' }))
    await userEvent.keyboard('{Escape}')

    expect(screen.getByRole('button', { name: 'Dana Sorkin' })).toHaveFocus()
  })

  it('should keep the search box and filter usable after returning from a detail', async () => {
    renderDirectory()

    await userEvent.click(screen.getByRole('button', { name: 'Dana Sorkin' }))
    await userEvent.keyboard('{Escape}')
    await userEvent.type(searchBox(), 'Palewood')

    await waitForNames(['Tomer Reznik'])
  })

  it('should hand the save the member as it was and as it is now', async () => {
    const onSaveMember = renderDirectory()

    await userEvent.click(screen.getByRole('button', { name: 'Dana Sorkin' }))
    await userEvent.click(screen.getByRole('button', { name: /^edit$/i }))
    const cityField = screen.getByLabelText('City')
    await userEvent.clear(cityField)
    await userEvent.type(cityField, 'Haifa')
    await userEvent.click(screen.getByRole('button', { name: /^save$/i }))

    await waitFor(() => {
      expect(onSaveMember).toHaveBeenCalledWith({
        originalMember: dana,
        updatedMember: { ...dana, city: 'Haifa' },
      })
    })
  })

  it('should never tell the organiser their edits stayed in this browser', async () => {
    renderDirectory()

    await userEvent.click(screen.getByRole('button', { name: 'Dana Sorkin' }))
    await userEvent.click(screen.getByRole('button', { name: /^edit$/i }))
    const cityField = screen.getByLabelText('City')
    await userEvent.clear(cityField)
    await userEvent.type(cityField, 'Haifa')
    await userEvent.click(screen.getByRole('button', { name: /^save$/i }))

    expect(await screen.findByText(/saved to the google sheet/i)).toBeInTheDocument()
    expect(screen.queryByText(/in this browser only/i)).not.toBeInTheDocument()
  })
})

describe('MembersDirectory, filtering by events', () => {
  it('should not read every event until somebody filters by them', () => {
    const eventHistory = eventHistoryIn(IDLE_HISTORY)
    renderDirectory(undefined, eventHistory)

    expect(eventHistory.request).not.toHaveBeenCalled()
  })

  it('should start reading the events when a count is chosen, and say it is counting', async () => {
    const eventHistory = eventHistoryIn({ status: 'loading' })
    renderDirectory(undefined, eventHistory)

    await userEvent.click(eventChips().getByRole('button', { name: 'No events' }))

    expect(eventHistory.request).toHaveBeenCalled()
    expect(screen.getByRole('status')).toHaveTextContent(/counting/i)
    expect(screen.queryByRole('table', { name: /members/i })).not.toBeInTheDocument()
  })

  it('should show only the active members who have been to no event', async () => {
    renderDirectory(undefined, eventHistoryIn(HISTORY_READ))

    await userEvent.click(eventChips().getByRole('button', { name: /^No events/ }))

    expect(listedNames()).toEqual(['Roni Halperin'])
  })

  it('should count each chip from the members on screen', () => {
    renderDirectory(undefined, eventHistoryIn(HISTORY_READ))

    expect(eventChips().getByRole('button', { name: 'No events 1' })).toBeInTheDocument()
    expect(eventChips().getByRole('button', { name: '1 event 1' })).toBeInTheDocument()
    expect(eventChips().getByRole('button', { name: '2 events 1' })).toBeInTheDocument()
    expect(eventChips().getByRole('button', { name: '3+ events 0' })).toBeInTheDocument()
  })

  it('should copy the emails of exactly the members on screen', async () => {
    const user = userEvent.setup()
    renderDirectory(undefined, eventHistoryIn(HISTORY_READ))

    await user.click(eventChips().getByRole('button', { name: /^No events/ }))
    await user.click(screen.getByRole('button', { name: 'Copy 1 email' }))

    expect(await navigator.clipboard.readText()).toBe('roni@example.com')
    expect(screen.getByRole('button', { name: 'Copied 1 email' })).toBeInTheDocument()
  })
})

describe('MembersDirectory, opened from the Overview with an events band', () => {
  it('should start on that band, read the events, and show only those members', () => {
    const eventHistory = eventHistoryIn(HISTORY_READ)
    render(
      <MembersDirectory
        eventHistory={eventHistory}
        initialEventCountFilter="none"
        joinDates={NO_JOIN_DATES}
        members={everyone}
        onExportToSheet={createdSheet()}
        onSaveMember={vi.fn().mockResolvedValue(undefined)}
        renderEventHistory={() => null}
      />,
    )

    expect(eventHistory.request).toHaveBeenCalled()
    expect(eventChips().getByRole('button', { name: /^No events/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(listedNames()).toEqual(['Roni Halperin'])
  })
})

const genderCells = () => within(screen.getByRole('group', { name: 'Gender' }))

const sortCells = () => within(screen.getByRole('group', { name: 'Sort by' }))

/* Tomer joined first, then Dana; nobody can date Roni. */
const JOINED: MemberJoinDatesState = {
  status: 'ready',
  joinDates: new Map([
    [dana.rowNumber, new Date(2025, 2, 8)],
    [tomer.rowNumber, new Date(2024, 0, 15)],
  ]),
}

describe('MembersDirectory, by gender', () => {
  it('should show only the women, and count each answer among the members on screen', async () => {
    renderDirectory()

    expect(genderCells().getByRole('button', { name: 'Women 1' })).toBeInTheDocument()
    expect(genderCells().getByRole('button', { name: 'Men 1' })).toBeInTheDocument()
    expect(genderCells().getByRole('button', { name: 'Gender not recorded 1' })).toBeInTheDocument()

    await userEvent.click(genderCells().getByRole('button', { name: /^Women/ }))

    expect(listedNames()).toEqual(['Dana Sorkin'])
  })

  it('should list the members with no gender recorded on their own', async () => {
    renderDirectory()

    await userEvent.click(genderCells().getByRole('button', { name: /^Gender not recorded/ }))

    expect(listedNames()).toEqual(['Roni Halperin'])
  })
})

describe('MembersDirectory, sorted by date joined', () => {
  it('should put the newest first, with the members nobody can date last, and say each date', async () => {
    renderDirectory(undefined, undefined, JOINED)

    await userEvent.click(sortCells().getByRole('button', { name: 'Newest members first' }))

    expect(listedNames()).toEqual(['Dana Sorkin', 'Tomer Reznik', 'Roni Halperin'])
    expect(screen.getByText('Joined 8 Mar 2025')).toBeInTheDocument()
    expect(screen.getByText('Join date unknown')).toBeInTheDocument()
  })

  it('should put the longest-standing first and still keep the undated last', async () => {
    renderDirectory(undefined, undefined, JOINED)

    await userEvent.click(sortCells().getByRole('button', { name: 'Longest-standing members first' }))

    expect(listedNames()).toEqual(['Tomer Reznik', 'Dana Sorkin', 'Roni Halperin'])
  })

  it('should not show join dates on the rows in name order', () => {
    renderDirectory(undefined, undefined, JOINED)

    expect(screen.queryByText(/^Joined /)).not.toBeInTheDocument()
  })

  it('should say it is still reading the dates rather than show a wrong order', async () => {
    renderDirectory(undefined, undefined, { status: 'loading' })

    await userEvent.click(sortCells().getByRole('button', { name: 'Newest members first' }))

    expect(screen.getByRole('status')).toHaveTextContent(/reading when everybody joined/i)
    expect(listedNames()).toEqual(['Dana Sorkin', 'Tomer Reznik', 'Roni Halperin'])
  })
})

describe('MembersDirectory, exporting to Google Sheets', () => {
  it('should make a sheet of exactly the members on screen, in their order, and link to it', async () => {
    const onExportToSheet = createdSheet()
    renderDirectory(undefined, undefined, JOINED, onExportToSheet)
    await userEvent.click(sortCells().getByRole('button', { name: 'Newest members first' }))

    await userEvent.click(screen.getByRole('button', { name: 'Export 3 members to Google Sheets' }))

    const [[{ title, rows }]] = onExportToSheet.mock.calls as [
      [{ title: string; rows: readonly (readonly string[])[] }],
    ]
    expect(title).toMatch(/^PrideTech members · Active · Newest first · \d{1,2} \w{3} \d{4}$/)
    expect(rows[0]).toEqual([
      'Name',
      'Email',
      'Other emails',
      'Phone',
      'Company',
      'Title',
      'City',
      'LinkedIn',
      'Gender',
      'Interests',
      'Shirt size',
      'Status',
      'Removal reason',
      'Informed for membership',
      'Joined',
      'Approved at',
      'Notes',
    ])
    expect(rows.slice(1).map((row) => [row[0], row[1], row[8], row[14]])).toEqual([
      ['Dana Sorkin', 'dana.sorkin@example.com', 'F', '2025-03-08'],
      ['Tomer Reznik', 'tomer.reznik@example.com', 'M', '2024-01-15'],
      ['Roni Halperin', 'roni@example.com', '', ''],
    ])
    const link = await screen.findByRole('link', { name: title })
    expect(link).toHaveAttribute('href', 'https://docs.google.com/spreadsheets/d/export-1/edit')
    expect(link).toHaveAttribute('target', '_blank')
  })

  it('should name the filters in the sheet title', async () => {
    const onExportToSheet = createdSheet()
    renderDirectory(undefined, undefined, JOINED, onExportToSheet)
    await userEvent.click(genderCells().getByRole('button', { name: /^Women/ }))

    await userEvent.click(screen.getByRole('button', { name: 'Export 1 member to Google Sheets' }))

    const [[{ title }]] = onExportToSheet.mock.calls as [[{ title: string }]]
    expect(title).toMatch(/^PrideTech members · Active · Women · /)
  })

  it('should wait for the join dates before exporting', () => {
    renderDirectory(undefined, undefined, { status: 'loading' })

    expect(screen.getByRole('button', { name: /export to google sheets/i })).toBeDisabled()
  })

  it('should export without join dates when they could not be read', async () => {
    const onExportToSheet = createdSheet()
    renderDirectory(undefined, undefined, { status: 'failed', message: 'No Leads tab.' }, onExportToSheet)

    await userEvent.click(screen.getByRole('button', { name: 'Export 3 members to Google Sheets' }))

    expect(onExportToSheet).toHaveBeenCalled()
  })

  it('should say why when Google refused to make the sheet', async () => {
    renderDirectory(
      undefined,
      undefined,
      JOINED,
      vi.fn().mockRejectedValue(new Error('Google refused: quota exceeded.')),
    )

    await userEvent.click(screen.getByRole('button', { name: 'Export 3 members to Google Sheets' }))

    expect(await screen.findByText('Google refused: quota exceeded.')).toBeInTheDocument()
  })
})
