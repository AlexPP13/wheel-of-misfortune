import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'

import App from './App'
import { getStoredState, STORAGE_KEY } from './lib/app-state'
import { CarnivalAudio } from './lib/carnivalAudio'

function storePopulatedState() {
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({
      users: [{ id: 'user-1', name: 'Ada', disabled: false }],
      chores: [{ id: 'chore-1', name: 'Dishes', disabled: false }],
      assignments: [{ userId: 'user-1', choreId: 'chore-1' }],
      historyCounts: { 'user-1': 3 },
      choreHistoryCounts: { 'chore-1': { 'user-1': 2 } },
    }),
  )
}

describe('App round roster', () => {
  afterEach(() => {
    localStorage.clear()
  })

  it('moves a user between the lists and restores the selection after reload', async () => {
    storePopulatedState()
    const { unmount } = render(<App />)
    const available = within(screen.getByRole('region', { name: 'Available users' }))
    const selected = within(screen.getByRole('region', { name: 'Selected for the round' }))

    await userEvent.click(selected.getByRole('button', { name: 'Move to available: Ada' }))

    const selectAda = available.getByRole('button', { name: 'Select for round: Ada' })
    expect(selectAda).toHaveFocus()
    expect(selected.queryByText('Ada')).not.toBeInTheDocument()
    expect(getStoredState().users[0].disabled).toBe(true)

    await userEvent.keyboard('{Enter}')

    expect(selected.getByRole('button', { name: 'Move to available: Ada' })).toHaveFocus()
    expect(available.queryByText('Ada')).not.toBeInTheDocument()
    unmount()
    render(<App />)
    expect(within(screen.getByRole('region', { name: 'Selected for the round' })).getByText('Ada')).toBeInTheDocument()
  })
})

describe('App complete reset confirmation', () => {
  afterEach(() => {
    localStorage.clear()
    vi.restoreAllMocks()
  })

  it('does not reset stored state when confirmation is canceled', async () => {
    storePopulatedState()
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(false)

    render(<App />)

    await userEvent.click(screen.getByRole('button', { name: 'Settings' }))
    await userEvent.click(screen.getByRole('button', { name: 'Complete reset' }))

    expect(confirmSpy).toHaveBeenCalledWith(
      'This will delete all users, chores, assignments, and history. Continue?',
    )
    await userEvent.click(screen.getByRole('button', { name: /Users/ }))
    expect(screen.getByText('Ada')).toBeInTheDocument()
    expect(localStorage.getItem(STORAGE_KEY)).toContain('Ada')
  })

  it('resets stored state after confirmation', async () => {
    storePopulatedState()
    vi.spyOn(window, 'confirm').mockReturnValue(true)

    render(<App />)

    await userEvent.click(screen.getByRole('button', { name: 'Settings' }))
    await userEvent.click(screen.getByRole('button', { name: 'Complete reset' }))

    await waitFor(() => {
      expect(screen.queryByText('Ada')).not.toBeInTheDocument()
      expect(localStorage.getItem(STORAGE_KEY)).not.toContain('Ada')
      expect(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}').resultSoundPreference).toBe('fruit-machine')
    })
  })

  it('persists the selected result sound preference', async () => {
    render(<App />)

    await userEvent.click(screen.getByRole('button', { name: /settings/i }))
    await userEvent.click(screen.getByRole('radio', { name: 'Jackpot fanfare' }))

    await waitFor(() => {
      expect(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}').resultSoundPreference).toBe('jackpot-fanfare')
    })
  })
})

describe('App assignment recency', () => {
  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
    localStorage.clear()
  })

  it('uses the previous round after a reload and records the next recipient', async () => {
    vi.useFakeTimers()
    vi.spyOn(CarnivalAudio.prototype, 'start').mockResolvedValue(undefined)
    vi.spyOn(CarnivalAudio.prototype, 'playBell').mockResolvedValue(undefined)
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
    const now = new Date('2026-12-22T12:00:00Z')
    vi.setSystemTime(now)
    const previousAssignment = { userId: 'user-1', choreId: 'chore-1', assignedAt: now.getTime() - 3_600_000 }
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      users: [
        { id: 'user-1', name: 'Ada', disabled: false },
        { id: 'user-2', name: 'Grace', disabled: false },
      ],
      chores: [{ id: 'chore-1', name: 'Dishes', disabled: false }],
      assignments: [previousAssignment],
      assignmentHistory: [previousAssignment],
      historyCounts: { 'user-1': 1, 'user-2': 10 },
    }))

    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: /Play/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Reset round' }))
    expect(getStoredState().assignmentHistory).toEqual([previousAssignment])

    fireEvent.click(screen.getByRole('button', { name: 'Spin wheel' }))
    await act(() => vi.advanceTimersByTimeAsync(6_000))

    const { assignments, assignmentHistory } = getStoredState()
    expect(assignments).toEqual([
      { userId: 'user-2', choreId: 'chore-1', assignedAt: expect.any(Number) },
    ])
    expect(assignmentHistory).toEqual([previousAssignment, ...assignments])
  })
})
