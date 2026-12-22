import type {
  Assignment,
  Chore,
  ChoreHistoryStats,
  DatedAssignment,
  FairnessDistributionEntry,
  HistoryStats,
  PersistedState,
  ResultSoundPreference,
  User,
} from '../types/app'

export const STORAGE_KEY = 'wheel-of-unfortune-state'

export const DEFAULT_RESULT_SOUND_PREFERENCE: ResultSoundPreference = 'fruit-machine'

const MAX_ASSIGNMENT_CANDIDATES = 5000
const DAY_MS = 24 * 60 * 60 * 1000
const ASSIGNMENT_HISTORY_WINDOW_MS = 30 * DAY_MS

export function createDefaultState(): PersistedState {
  return {
    users: [],
    chores: [],
    assignments: [],
    assignmentHistory: [],
    historyCounts: {},
    choreHistoryCounts: {},
    battleUserIdsThisRound: [],
    resultSoundPreference: DEFAULT_RESULT_SOUND_PREFERENCE,
  }
}

export function getStoredState(): PersistedState {
  const fallback = createDefaultState()

  try {
    const raw = localStorage.getItem(STORAGE_KEY)

    if (!raw) {
      return fallback
    }

    const parsed = JSON.parse(raw) as Partial<PersistedState>
    const users = Array.isArray(parsed.users)
      ? parsed.users
          .filter((user): user is User => Boolean(user?.id) && Boolean(user?.name))
          .map((user) => ({
            id: user.id,
            name: user.name,
            disabled: Boolean(user.disabled),
          }))
      : fallback.users
    const chores = Array.isArray(parsed.chores)
      ? parsed.chores
          .filter((chore): chore is PersistedState['chores'][number] => Boolean(chore?.id) && Boolean(chore?.name))
          .map((chore) => ({
            id: chore.id,
            name: chore.name,
            disabled: Boolean(chore.disabled),
          }))
      : fallback.chores
    const assignments = sanitizeAssignments(parsed.assignments, users, chores)
    const assignmentHistory = readAssignmentHistory(parsed.assignmentHistory, users)
    const battleUserIdsThisRound = Array.isArray(parsed.battleUserIdsThisRound)
      ? parsed.battleUserIdsThisRound.filter((userId): userId is string => (
        typeof userId === 'string' && users.some((user) => user.id === userId)
      ))
      : []
    const incomingCounts = parsed.historyCounts ?? {}
    const incomingChoreHistoryCounts = parsed.choreHistoryCounts ?? {}

    const historyCounts = users.reduce<HistoryStats>((acc, user) => {
      const count = incomingCounts[user.id]
      acc[user.id] = typeof count === 'number' ? count : 0
      return acc
    }, {})

    const choreHistoryCounts = chores.reduce<ChoreHistoryStats>((acc, chore) => {
      const choreCounts = incomingChoreHistoryCounts[chore.id]

      acc[chore.id] = users.reduce<HistoryStats>((userAcc, user) => {
        const count = choreCounts?.[user.id]
        userAcc[user.id] = typeof count === 'number' ? count : 0
        return userAcc
      }, {})

      return acc
    }, {})

    const resultSoundPreference = isResultSoundPreference(parsed.resultSoundPreference)
      ? parsed.resultSoundPreference
      : fallback.resultSoundPreference

    return {
      users, chores, assignments, assignmentHistory, historyCounts, choreHistoryCounts,
      battleUserIdsThisRound, resultSoundPreference,
    }
  } catch {
    return fallback
  }
}

function isResultSoundPreference(value: unknown): value is ResultSoundPreference {
  return value === 'random' || ['fruit-machine', 'jackpot-fanfare', 'arcade-cheer'].includes(value as string)
}

export function sanitizeAssignments(assignments: unknown, users: User[], chores: Chore[]): Assignment[] {
  if (!Array.isArray(assignments)) {
    return []
  }

  const userIds = new Set(users.map((user) => user.id))
  const choreIds = new Set(chores.map((chore) => chore.id))
  const seenChoreIds = new Set<string>()

  return assignments.filter((assignment): assignment is Assignment => {
    if (!assignment || typeof assignment !== 'object') {
      return false
    }

    const candidate = assignment as Partial<Assignment>

    if (
      typeof candidate.userId !== 'string' ||
      typeof candidate.choreId !== 'string' ||
      !userIds.has(candidate.userId) ||
      !choreIds.has(candidate.choreId) ||
      seenChoreIds.has(candidate.choreId)
    ) {
      return false
    }

    seenChoreIds.add(candidate.choreId)
    return true
  })
}

function readAssignmentHistory(history: unknown, users: User[]): DatedAssignment[] {
  if (!Array.isArray(history)) {
    return []
  }

  const userIds = new Set(users.map((user) => user.id))
  const cutoff = Date.now() - ASSIGNMENT_HISTORY_WINDOW_MS

  return history.filter((entry): entry is DatedAssignment => (
    typeof entry?.userId === 'string'
    && userIds.has(entry.userId)
    && typeof entry.choreId === 'string'
    && Number.isFinite(entry.assignedAt)
    && entry.assignedAt >= cutoff
  ))
}

export function recordAssignment(
  history: DatedAssignment[],
  assignment: DatedAssignment,
  previousOwner?: Assignment,
): DatedAssignment[] {
  const cutoff = assignment.assignedAt - ASSIGNMENT_HISTORY_WINDOW_MS
  const retained = history.filter((entry) => (
    entry.assignedAt >= cutoff
    && !(entry.choreId === previousOwner?.choreId
      && entry.userId === previousOwner.userId
      && entry.assignedAt === previousOwner.assignedAt)
  ))

  return [...retained, assignment]
}

export type HistoryWager = {
  userId: string
  choreId: string
  amount: number
}

export type HistoryBattleResult = {
  winnerUserId: string
  loserUserIds: string[]
  transferredWagers: HistoryWager[]
  historyCounts: HistoryStats
  choreHistoryCounts: ChoreHistoryStats
}

export function transferAssignmentOwner({
  choreId,
  fromUserId,
  toUserId,
  assignments,
  assignmentHistory,
  historyCounts,
  choreHistoryCounts,
}: {
  choreId: string
  fromUserId: string
  toUserId: string
  assignments: Assignment[]
  assignmentHistory: DatedAssignment[]
  historyCounts: HistoryStats
  choreHistoryCounts: ChoreHistoryStats
}, now = Date.now()): {
  assignments: Assignment[]
  assignmentHistory: DatedAssignment[]
  historyCounts: HistoryStats
  choreHistoryCounts: ChoreHistoryStats
} | null {
  if (fromUserId === toUserId) {
    return null
  }

  const currentAssignment = assignments.find((assignment) => assignment.choreId === choreId)

  if (!currentAssignment || currentAssignment.userId !== fromUserId) {
    return null
  }

  const updatedAssignment: DatedAssignment = { choreId, userId: toUserId, assignedAt: now }

  return {
    assignments: assignments.map((assignment) =>
      assignment === currentAssignment ? updatedAssignment : assignment,
    ),
    assignmentHistory: recordAssignment(assignmentHistory, updatedAssignment, currentAssignment),
    historyCounts: {
      ...historyCounts,
      [fromUserId]: Math.max((historyCounts[fromUserId] ?? 0) - 1, 0),
      [toUserId]: (historyCounts[toUserId] ?? 0) + 1,
    },
    choreHistoryCounts: {
      ...choreHistoryCounts,
      [choreId]: {
        ...choreHistoryCounts[choreId],
        [fromUserId]: Math.max((choreHistoryCounts[choreId]?.[fromUserId] ?? 0) - 1, 0),
        [toUserId]: (choreHistoryCounts[choreId]?.[toUserId] ?? 0) + 1,
      },
    },
  }
}

export function resolveHistoryBattle({
  participantUserIds,
  wagers,
  historyCounts,
  choreHistoryCounts,
  rng = Math.random,
}: {
  participantUserIds: string[]
  wagers: HistoryWager[]
  historyCounts: HistoryStats
  choreHistoryCounts: ChoreHistoryStats
  rng?: () => number
}): HistoryBattleResult | null {
  if (participantUserIds.length < 2 || new Set(participantUserIds).size !== participantUserIds.length) {
    return null
  }

  const normalizedWagers = wagers.filter((wager) => (
    participantUserIds.includes(wager.userId)
    && typeof wager.choreId === 'string'
    && Number.isInteger(wager.amount)
    && wager.amount > 0
  ))
  const wagerTotals = new Map(participantUserIds.map((userId) => [userId, 0]))

  for (const wager of normalizedWagers) {
    const available = choreHistoryCounts[wager.choreId]?.[wager.userId] ?? 0
    const committed = wagerTotals.get(`${wager.userId}:${wager.choreId}`) ?? 0

    if (committed + wager.amount > available) {
      return null
    }

    wagerTotals.set(`${wager.userId}:${wager.choreId}`, committed + wager.amount)
    wagerTotals.set(wager.userId, (wagerTotals.get(wager.userId) ?? 0) + wager.amount)
  }

  if (participantUserIds.some((userId) => (wagerTotals.get(userId) ?? 0) === 0)) return null

  const winnerUserId = participantUserIds[Math.min(Math.floor(rng() * participantUserIds.length), participantUserIds.length - 1)]
  const loserUserIds = participantUserIds.filter((userId) => userId !== winnerUserId)
  const transferredWagers = normalizedWagers.filter((wager) => loserUserIds.includes(wager.userId))
  const transferredAmount = transferredWagers.reduce((total, wager) => total + wager.amount, 0)
  const nextChoreHistoryCounts = { ...choreHistoryCounts }

  for (const wager of transferredWagers) {
    nextChoreHistoryCounts[wager.choreId] = {
      ...nextChoreHistoryCounts[wager.choreId],
      [wager.userId]: (nextChoreHistoryCounts[wager.choreId]?.[wager.userId] ?? 0) - wager.amount,
      [winnerUserId]: (nextChoreHistoryCounts[wager.choreId]?.[winnerUserId] ?? 0) + wager.amount,
    }
  }

  return {
    winnerUserId,
    loserUserIds,
    transferredWagers,
    historyCounts: {
      ...historyCounts,
      [winnerUserId]: (historyCounts[winnerUserId] ?? 0) + transferredAmount,
      ...loserUserIds.reduce<HistoryStats>((counts, userId) => ({
        ...counts,
        [userId]: Math.max((historyCounts[userId] ?? 0) - (wagerTotals.get(userId) ?? 0), 0),
      }), {}),
    },
    choreHistoryCounts: nextChoreHistoryCounts,
  }
}

export function chooseFairestUser(
  users: User[],
  counts: HistoryStats,
  choreId: string,
  choreHistoryCounts: ChoreHistoryStats,
) {
  if (users.length === 0) {
    throw new Error('Cannot choose from an empty user list')
  }

  const weightedUsers = getFairnessDistribution(users, counts, choreId, choreHistoryCounts)
  const totalWeight = weightedUsers.reduce((sum, entry) => sum + entry.weight, 0)
  let roll = Math.random() * totalWeight

  for (const entry of weightedUsers) {
    roll -= entry.weight

    if (roll <= 0) {
      return entry.user
    }
  }

  return weightedUsers[weightedUsers.length - 1].user
}

export function chooseFairestAssignments(
  chores: Chore[],
  users: User[],
  assignmentHistory: DatedAssignment[],
  existingRoundAssignments: Assignment[] = [],
  roundChores: Chore[] = chores,
  now = Date.now(),
): Assignment[] {
  if (chores.length === 0) {
    return []
  }

  if (users.length === 0) {
    throw new Error('Cannot choose from an empty user list')
  }

  const workload = getAssignmentWorkload(assignmentHistory, now)
  const candidates = buildAssignmentCandidates(chores, users, workload, existingRoundAssignments, roundChores, true)
  const viableCandidates = candidates.length > 0
    ? candidates
    : buildAssignmentCandidates(chores, users, workload, existingRoundAssignments, roundChores, false)

  const scoredCandidates = viableCandidates
    .map((assignments) => ({ assignments, score: scoreAssignments(assignments, users, workload) }))
    .sort((left, right) => compareAssignmentScores(left.score, right.score))
  const bestScore = scoredCandidates[0]?.score
  if (!bestScore) return []

  const bestCandidates = scoredCandidates.filter(({ score }) => compareAssignmentScores(score, bestScore) === 0)
  const chosenIndex = Math.floor(Math.random() * bestCandidates.length)

  return bestCandidates[chosenIndex].assignments
}

type AssignmentWorkload = {
  recent: Map<string, number>
  monthly: Map<string, number>
  byChore: Map<string, Map<string, number>>
}

function getAssignmentWorkload(history: DatedAssignment[], now: number): AssignmentWorkload {
  const recent = new Map<string, number>()
  const monthly = new Map<string, number>()
  const byChore = new Map<string, Map<string, number>>()

  for (const { userId, choreId, assignedAt } of history) {
    const age = now - assignedAt
    if (age < 0 || age > ASSIGNMENT_HISTORY_WINDOW_MS) continue

    monthly.set(userId, (monthly.get(userId) ?? 0) + 1)
    const choreCounts = byChore.get(choreId) ?? new Map<string, number>()
    choreCounts.set(userId, (choreCounts.get(userId) ?? 0) + 1)
    byChore.set(choreId, choreCounts)

    if (age <= 7 * DAY_MS) {
      const weight = age <= 2 * DAY_MS ? 2 : 1
      recent.set(userId, (recent.get(userId) ?? 0) + weight)
    }
  }

  return { recent, monthly, byChore }
}

function buildAssignmentCandidates(
  chores: Chore[],
  users: User[],
  workload: AssignmentWorkload,
  existingRoundAssignments: Assignment[],
  roundChores: Chore[],
  enforceEvenDistribution: boolean,
) {
  const candidates: Assignment[][] = []
  const current: Assignment[] = []
  const assignmentCounts = new Map(users.map((user) => [user.id, 0]))
  const roundChoreIds = new Set(roundChores.map((chore) => chore.id))
  let relevantExistingAssignmentCount = 0

  for (const assignment of existingRoundAssignments) {
    if (!roundChoreIds.has(assignment.choreId) || !assignmentCounts.has(assignment.userId)) {
      continue
    }

    relevantExistingAssignmentCount += 1
    assignmentCounts.set(assignment.userId, (assignmentCounts.get(assignment.userId) ?? 0) + 1)
  }

  const totalRoundAssignments = relevantExistingAssignmentCount + chores.length
  const targetPerUser = Math.floor(totalRoundAssignments / users.length)
  const usersWithExtraAssignment = totalRoundAssignments % users.length
  const maxAssignmentsPerUser = targetPerUser + (usersWithExtraAssignment > 0 ? 1 : 0)
  const tieBreakers = new Map(users.map((user) => [user.id, Math.random()]))

  function visit(choreIndex: number) {
    if (choreIndex === chores.length) {
      const isEvenRoundDistribution = users.every((user) => {
        const userAssignmentCount = assignmentCounts.get(user.id) ?? 0

        return userAssignmentCount >= targetPerUser && userAssignmentCount <= maxAssignmentsPerUser
      })

      if (!enforceEvenDistribution || isEvenRoundDistribution) {
        candidates.push([...current])
      }

      return
    }

    const choreCounts = workload.byChore.get(chores[choreIndex].id)
    const sortedUsers = [...users].sort((left, right) => (
      (workload.recent.get(left.id) ?? 0) - (workload.recent.get(right.id) ?? 0)
      || (choreCounts?.get(left.id) ?? 0) - (choreCounts?.get(right.id) ?? 0)
      || (workload.monthly.get(left.id) ?? 0) - (workload.monthly.get(right.id) ?? 0)
      || (tieBreakers.get(left.id) ?? 0) - (tieBreakers.get(right.id) ?? 0)
    ))

    for (const user of sortedUsers) {
      if (candidates.length >= MAX_ASSIGNMENT_CANDIDATES) {
        return
      }

      const userAssignmentCount = assignmentCounts.get(user.id) ?? 0

      if (userAssignmentCount >= maxAssignmentsPerUser) {
        continue
      }

      current.push({ choreId: chores[choreIndex].id, userId: user.id })
      assignmentCounts.set(user.id, userAssignmentCount + 1)
      visit(choreIndex + 1)
      assignmentCounts.set(user.id, userAssignmentCount)
      current.pop()
    }
  }

  visit(0)

  return candidates
}

function scoreAssignments(
  assignments: Assignment[],
  users: User[],
  workload: AssignmentWorkload,
) {
  const projectedCounts = new Map(workload.monthly)
  let recentPenalty = 0
  let choreSpecificPenalty = 0

  for (const assignment of assignments) {
    const { userId, choreId } = assignment
    projectedCounts.set(userId, (projectedCounts.get(userId) ?? 0) + 1)
    recentPenalty += workload.recent.get(userId) ?? 0
    choreSpecificPenalty += workload.byChore.get(choreId)?.get(userId) ?? 0
  }

  const userCounts = users.map((user) => projectedCounts.get(user.id) ?? 0)
  const lowestOverallCount = Math.min(...userCounts)
  const highestOverallCount = Math.max(...userCounts)
  const overallSpreadPenalty = (highestOverallCount - lowestOverallCount) * users.length
  const distanceFromEvenPenalty = userCounts.reduce((sum, count) => {
    return sum + Math.abs(count - lowestOverallCount)
  }, 0)

  return { recentPenalty, choreSpecificPenalty, monthlyPenalty: overallSpreadPenalty + distanceFromEvenPenalty }
}

function compareAssignmentScores(left: ReturnType<typeof scoreAssignments>, right: ReturnType<typeof scoreAssignments>) {
  return left.recentPenalty - right.recentPenalty
    || left.choreSpecificPenalty - right.choreSpecificPenalty
    || left.monthlyPenalty - right.monthlyPenalty
}

export function getFairnessDistribution(
  users: User[],
  counts: HistoryStats,
  choreId: string,
  choreHistoryCounts: ChoreHistoryStats,
): FairnessDistributionEntry[] {
  if (users.length === 0) {
    return []
  }

  const lowestOverallCount = Math.min(...users.map((user) => counts[user.id] ?? 0))
  const highestOverallCount = Math.max(...users.map((user) => counts[user.id] ?? 0))
  const overallSpread = highestOverallCount - lowestOverallCount
  const choreCounts = choreHistoryCounts[choreId] ?? {}
  const lowestChoreCount = Math.min(...users.map((user) => choreCounts[user.id] ?? 0))
  const highestChoreCount = Math.max(...users.map((user) => choreCounts[user.id] ?? 0))
  const choreSpread = highestChoreCount - lowestChoreCount

  const weightedUsers = users.map((user) => {
    const overallCount = counts[user.id] ?? 0
    const choreCount = choreCounts[user.id] ?? 0
    const overallDistanceFromLowest = overallCount - lowestOverallCount
    const choreDistanceFromLowest = choreCount - lowestChoreCount
    const overallWeight = Math.max(1, overallSpread + 1 - overallDistanceFromLowest)
    const choreWeight = Math.max(1, choreSpread + 1 - choreDistanceFromLowest)

    return {
      user,
      overallCount,
      choreCount,
      weight: overallWeight * choreWeight,
    }
  })
  const totalWeight = weightedUsers.reduce((sum, entry) => sum + entry.weight, 0)

  return weightedUsers.map((entry) => ({
    ...entry,
    chance: totalWeight > 0 ? entry.weight / totalWeight : 0,
  }))
}

export function getUserAura(index: number) {
  const auras = [
    'contestant-card-theme-amber',
    'contestant-card-theme-ivory',
    'contestant-card-theme-olive',
    'contestant-card-theme-copper',
    'contestant-card-theme-slate',
  ]

  return auras[index % auras.length]
}
