import { afterEach, describe, expect, it, vi } from 'vitest'

import type { Assignment, Chore, ChoreHistoryStats, DatedAssignment, HistoryStats, User } from '../types/app'
import {
  STORAGE_KEY,
  chooseFairestAssignments,
  createDefaultState,
  getStoredState,
  resolveHistoryBattle,
  transferAssignmentOwner,
} from './app-state'

const users: User[] = [
  { id: 'user-1', name: 'Ada', disabled: false },
  { id: 'user-2', name: 'Grace', disabled: false },
]

const chores: Chore[] = [
  { id: 'chore-1', name: 'Dishes', disabled: false },
  { id: 'chore-2', name: 'Trash', disabled: false },
]

const DAY_MS = 24 * 60 * 60 * 1000
const now = Date.UTC(2026, 11, 22)

function storeState(state: unknown) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
}

function assignmentCounts(assignments: Assignment[]) {
  return assignments.reduce<Record<string, number>>((counts, assignment) => {
    counts[assignment.userId] = (counts[assignment.userId] ?? 0) + 1
    return counts
  }, {})
}

describe('getStoredState', () => {
  afterEach(() => {
    localStorage.clear()
    vi.restoreAllMocks()
  })

  it('returns createDefaultState() when localStorage is empty', () => {
    expect(getStoredState()).toEqual(createDefaultState())
  })

  it('returns createDefaultState() when stored JSON is invalid', () => {
    localStorage.setItem(STORAGE_KEY, '{nope')

    expect(getStoredState()).toEqual(createDefaultState())
  })

  it('accepts legacy football fields but ignores them', () => {
    storeState({
      users: [users[0]],
      chores: [chores[0]],
      footballPredictions: [{ userId: 'user-1', matchId: 'match-1', homeScore: 2, awayScore: 1 }],
      footballResults: [{ matchId: 'match-1', homeScore: 2, awayScore: 1 }],
    })

    expect(getStoredState()).toEqual({
      users: [users[0]],
      chores: [chores[0]],
      assignments: [],
      assignmentHistory: [],
      historyCounts: { 'user-1': 0 },
      choreHistoryCounts: { 'chore-1': { 'user-1': 0 } },
      battleUserIdsThisRound: [],
       resultSoundPreference: 'fruit-machine',
    })
  })

  it('sanitizes users and chores', () => {
    storeState({
      users: [users[0], null, { id: '', name: 'Missing id' }, { id: 'missing-name' }],
      chores: [chores[0], null, { id: '', name: 'Missing id' }, { id: 'missing-name' }],
    })

    expect(getStoredState()).toMatchObject({
      users: [users[0]],
      chores: [chores[0]],
    })
  })

  it('uses the legacy-compatible default when no result sound preference is stored', () => {
    storeState({ users, chores })

    expect(getStoredState().resultSoundPreference).toBe('fruit-machine')
  })

  it('keeps valid stored result sound preferences', () => {
    storeState({ users, chores, resultSoundPreference: 'jackpot-fanfare' })

    expect(getStoredState().resultSoundPreference).toBe('jackpot-fanfare')
  })

  it('keeps only assignments with valid userId and choreId', () => {
    storeState({
      users,
      chores,
      assignments: [
        { userId: 'user-1', choreId: 'chore-1' },
        { userId: 1, choreId: 'chore-2' },
        { userId: 'user-2', choreId: null },
        null,
      ],
    })

    expect(getStoredState().assignments).toEqual([{ userId: 'user-1', choreId: 'chore-1' }])
  })

  it('removes assignments referencing missing users', () => {
    storeState({
      users,
      chores,
      assignments: [
        { userId: 'missing-user', choreId: 'chore-1' },
        { userId: 'user-2', choreId: 'chore-2' },
      ],
    })

    expect(getStoredState().assignments).toEqual([{ userId: 'user-2', choreId: 'chore-2' }])
  })

  it('removes assignments referencing missing chores', () => {
    storeState({
      users,
      chores,
      assignments: [
        { userId: 'user-1', choreId: 'missing-chore' },
        { userId: 'user-2', choreId: 'chore-2' },
      ],
    })

    expect(getStoredState().assignments).toEqual([{ userId: 'user-2', choreId: 'chore-2' }])
  })

  it('deduplicates assignments by choreId', () => {
    storeState({
      users,
      chores,
      assignments: [
        { userId: 'user-1', choreId: 'chore-1' },
        { userId: 'user-2', choreId: 'chore-1' },
        { userId: 'user-2', choreId: 'chore-2' },
      ],
    })

    expect(getStoredState().assignments).toEqual([
      { userId: 'user-1', choreId: 'chore-1' },
      { userId: 'user-2', choreId: 'chore-2' },
    ])
  })

  it('rebuilds historyCounts only for sanitized users', () => {
    storeState({
      users,
      chores,
      historyCounts: { 'user-1': 3, 'user-2': 'bad', 'missing-user': 8 },
    })

    expect(getStoredState().historyCounts).toEqual({ 'user-1': 3, 'user-2': 0 })
  })

  it('keeps dated workload in the rolling window without inventing dates for older assignments', () => {
    vi.spyOn(Date, 'now').mockReturnValue(now)
    const assignment = { userId: 'user-1', choreId: 'chore-1' }
    const recent = { ...assignment, assignedAt: now - DAY_MS }
    storeState({
      users,
      chores,
      assignments: [assignment],
      assignmentHistory: [
        recent,
        { ...assignment, assignedAt: now - 31 * DAY_MS },
        { ...recent, userId: 'missing-user' },
        { ...assignment, assignedAt: 'yesterday' },
        null,
      ],
    })

    expect(getStoredState()).toMatchObject({
      assignments: [assignment],
      assignmentHistory: [recent],
    })
  })

  it('rebuilds choreHistoryCounts only for sanitized chores and users', () => {
    storeState({
      users,
      chores,
      choreHistoryCounts: {
        'chore-1': { 'user-1': 2, 'user-2': 'bad', 'missing-user': 4 },
        'missing-chore': { 'user-1': 9 },
      },
    })

    expect(getStoredState().choreHistoryCounts).toEqual({
      'chore-1': { 'user-1': 2, 'user-2': 0 },
      'chore-2': { 'user-1': 0, 'user-2': 0 },
    })
  })

})

describe('chooseFairestAssignments', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('returns [] when chores is empty', () => {
    expect(chooseFairestAssignments([], users, [])).toEqual([])
  })

  it('throws when users is empty', () => {
    expect(() => chooseFairestAssignments(chores, [], [])).toThrow('Cannot choose from an empty user list')
  })

  it('assigns every provided chore exactly once', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0)

    const assignments = chooseFairestAssignments(chores, users, [])

    expect(assignments).toHaveLength(chores.length)
    expect(new Set(assignments.map((assignment) => assignment.choreId))).toEqual(new Set(chores.map((chore) => chore.id)))
  })

  it('keeps round distribution even where possible', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0)

    const assignments = chooseFairestAssignments(
      [
        ...chores,
        { id: 'chore-3', name: 'Laundry', disabled: false },
        { id: 'chore-4', name: 'Vacuum', disabled: false },
      ],
      users,
      [{ userId: 'user-2', choreId: 'chore-1', assignedAt: Date.now() }],
    )

    expect(assignmentCounts(assignments)).toEqual({ 'user-1': 2, 'user-2': 2 })
  })

  it('respects existing round assignments', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0)

    const assignments = chooseFairestAssignments(
      [chores[1]],
      users,
      [{ userId: 'user-2', choreId: 'chore-2', assignedAt: Date.now() }],
      [{ userId: 'user-1', choreId: 'chore-1' }],
      chores,
    )

    expect(assignments).toEqual([{ userId: 'user-2', choreId: 'chore-2' }])
  })

  it('gives the recent recipient a break even when they have less monthly workload', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0)
    const history: DatedAssignment[] = [
      { userId: 'user-1', choreId: 'chore-1', assignedAt: now - DAY_MS },
      { userId: 'user-2', choreId: 'chore-1', assignedAt: now - 8 * DAY_MS },
      { userId: 'user-2', choreId: 'chore-2', assignedAt: now - 9 * DAY_MS },
    ]

    expect(chooseFairestAssignments([chores[0]], users, history, [], chores, now)).toEqual([
      { userId: 'user-2', choreId: 'chore-1' },
    ])
  })

  it('weighs a task yesterday more than one earlier in the week', () => {
    const history = [
      { userId: 'user-1', choreId: 'chore-1', assignedAt: now - DAY_MS },
      { userId: 'user-2', choreId: 'chore-1', assignedAt: now - 5 * DAY_MS },
    ]

    expect(chooseFairestAssignments([chores[0]], users, history, [], chores, now)).toEqual([
      { userId: 'user-2', choreId: 'chore-1' },
    ])
  })

  it('uses chore-specific history, then monthly workload, when recent workloads tie', () => {
    const history = [
      { userId: 'user-1', choreId: 'chore-2', assignedAt: now - 8 * DAY_MS },
      { userId: 'user-1', choreId: 'chore-2', assignedAt: now - 9 * DAY_MS },
      { userId: 'user-2', choreId: 'chore-1', assignedAt: now - 8 * DAY_MS },
      { userId: 'user-2', choreId: 'chore-1', assignedAt: now - 31 * DAY_MS },
      { userId: 'user-2', choreId: 'chore-1', assignedAt: now - 32 * DAY_MS },
    ]

    expect(chooseFairestAssignments([chores[0]], users, history, [], chores, now)).toEqual([
      { userId: 'user-1', choreId: 'chore-1' },
    ])
    const newChore = { id: 'chore-3', name: 'Laundry', disabled: false }
    expect(chooseFairestAssignments([newChore], users, history, [], [newChore], now)).toEqual([
      { userId: 'user-2', choreId: 'chore-3' },
    ])
  })

  it('gives the extra task to the user who did not get a recent assignment', () => {
    const history = [{ userId: 'user-1', choreId: 'chore-1', assignedAt: now - DAY_MS }]
    const roundChores = [...chores, { id: 'chore-3', name: 'Laundry', disabled: false }]

    const assignments = chooseFairestAssignments(roundChores, users, history, [], roundChores, now)

    expect(assignmentCounts(assignments)).toEqual({ 'user-1': 1, 'user-2': 2 })
  })
})

describe('transferAssignmentOwner', () => {
  const previousAssignment = { choreId: 'chore-1', userId: 'user-1', assignedAt: now - DAY_MS }
  const assignments = [previousAssignment]
  const assignmentHistory = [previousAssignment]
  const historyCounts: HistoryStats = { 'user-1': 1, 'user-2': 0 }
  const choreHistoryCounts: ChoreHistoryStats = { 'chore-1': { 'user-1': 1, 'user-2': 0 } }

  it('transfers the chore and updates all history counts', () => {
    const result = transferAssignmentOwner({
      choreId: 'chore-1',
      fromUserId: 'user-1',
      toUserId: 'user-2',
      assignments,
      assignmentHistory,
      historyCounts,
      choreHistoryCounts,
    }, now)

    const transferredAssignment = { choreId: 'chore-1', userId: 'user-2', assignedAt: now }
    expect(result).toEqual({
      assignments: [transferredAssignment],
      assignmentHistory: [transferredAssignment],
      historyCounts: { 'user-1': 0, 'user-2': 1 },
      choreHistoryCounts: { 'chore-1': { 'user-1': 0, 'user-2': 1 } },
    })
  })

  it('clamps decremented counts at 0', () => {
    const result = transferAssignmentOwner({
      choreId: 'chore-1',
      fromUserId: 'user-1',
      toUserId: 'user-2',
      assignments,
      assignmentHistory,
      historyCounts: { 'user-1': 0, 'user-2': 0 },
      choreHistoryCounts: { 'chore-1': { 'user-1': 0, 'user-2': 0 } },
    })

    expect(result?.historyCounts['user-1']).toBe(0)
    expect(result?.choreHistoryCounts['chore-1']['user-1']).toBe(0)
  })

  it('returns null for missing or stale assignments', () => {
    expect(
      transferAssignmentOwner({
        choreId: 'missing-chore',
        fromUserId: 'user-1',
        toUserId: 'user-2',
        assignments,
        assignmentHistory,
        historyCounts,
        choreHistoryCounts,
      }),
    ).toBeNull()
    expect(
      transferAssignmentOwner({
        choreId: 'chore-1',
        fromUserId: 'user-2',
        toUserId: 'user-1',
        assignments,
        assignmentHistory,
        historyCounts,
        choreHistoryCounts,
      }),
    ).toBeNull()
  })

  it('returns null when users match', () => {
    expect(
      transferAssignmentOwner({
        choreId: 'chore-1',
        fromUserId: 'user-1',
        toUserId: 'user-1',
        assignments,
        assignmentHistory,
        historyCounts,
        choreHistoryCounts,
      }),
    ).toBeNull()
  })
})

describe('resolveHistoryBattle', () => {
  const historyCounts: HistoryStats = { 'user-1': 2, 'user-2': 1, 'user-3': 0 }
  const choreHistoryCounts: ChoreHistoryStats = {
    'chore-1': { 'user-1': 1, 'user-2': 0, 'user-3': 0 },
    'chore-2': { 'user-1': 0, 'user-2': 1, 'user-3': 0 },
    'chore-3': { 'user-1': 1, 'user-2': 0, 'user-3': 0 },
  }

  it('returns null unless at least two contestants have valid wagers', () => {
    expect(
      resolveHistoryBattle({
        participantUserIds: ['user-1'],
        wagers: [],
        historyCounts,
        choreHistoryCounts,
      }),
    ).toBeNull()
  })

  it('uses a 50 / 50 roll and transfers only the loser’s exact task history wager', () => {
    const result = resolveHistoryBattle({
      participantUserIds: ['user-1', 'user-2'],
      wagers: [
        { userId: 'user-1', choreId: 'chore-1', amount: 1 },
        { userId: 'user-1', choreId: 'chore-3', amount: 1 },
        { userId: 'user-2', choreId: 'chore-2', amount: 1 },
      ],
      historyCounts,
      choreHistoryCounts,
      rng: () => 0.1,
    })

    expect(result?.winnerUserId).toBe('user-1')
    expect(result?.loserUserIds).toEqual(['user-2'])
    expect(result?.transferredWagers).toEqual([{ userId: 'user-2', choreId: 'chore-2', amount: 1 }])
    expect(result?.historyCounts).toEqual({ 'user-1': 3, 'user-2': 0, 'user-3': 0 })
    expect(result?.choreHistoryCounts['chore-1']).toEqual({ 'user-1': 1, 'user-2': 0, 'user-3': 0 })
    expect(result?.choreHistoryCounts['chore-2']).toEqual({ 'user-1': 1, 'user-2': 0, 'user-3': 0 })
    expect(result?.choreHistoryCounts['chore-3']).toEqual({ 'user-1': 1, 'user-2': 0, 'user-3': 0 })
  })

  it('rejects a wager that exceeds available task history', () => {
    const result = resolveHistoryBattle({
      participantUserIds: ['user-1', 'user-2'],
      wagers: [
        { userId: 'user-1', choreId: 'chore-1', amount: 2 },
        { userId: 'user-2', choreId: 'chore-2', amount: 1 },
      ],
      historyCounts,
      choreHistoryCounts,
    })

    expect(result).toBeNull()
  })

  it('gives one equally selected winner every other contestant’s wagered history', () => {
    const result = resolveHistoryBattle({
      participantUserIds: ['user-1', 'user-2', 'user-3'],
      wagers: [
        { userId: 'user-1', choreId: 'chore-1', amount: 1 },
        { userId: 'user-2', choreId: 'chore-2', amount: 1 },
        { userId: 'user-3', choreId: 'chore-1', amount: 1 },
      ],
      historyCounts: { 'user-1': 2, 'user-2': 1, 'user-3': 1 },
      choreHistoryCounts: {
        'chore-1': { 'user-1': 1, 'user-2': 0, 'user-3': 1 },
        'chore-2': { 'user-1': 0, 'user-2': 1, 'user-3': 0 },
      },
      rng: () => 0.9,
    })

    expect(result?.winnerUserId).toBe('user-3')
    expect(result?.loserUserIds).toEqual(['user-1', 'user-2'])
    expect(result?.historyCounts).toEqual({ 'user-1': 1, 'user-2': 0, 'user-3': 3 })
    expect(result?.choreHistoryCounts).toEqual({
      'chore-1': { 'user-1': 0, 'user-2': 0, 'user-3': 2 },
      'chore-2': { 'user-1': 0, 'user-2': 0, 'user-3': 1 },
    })
  })
})
