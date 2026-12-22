export type User = {
  id: string
  name: string
  disabled: boolean
}

export type Chore = {
  id: string
  name: string
  disabled: boolean
}

export type Assignment = {
  choreId: string
  userId: string
  assignedAt?: number
}

export type DatedAssignment = Assignment & { assignedAt: number }

export type HistoryStats = Record<string, number>

export type ChoreHistoryStats = Record<string, Record<string, number>>

export type ResultSoundPreference =
  | 'fruit-machine'
  | 'jackpot-fanfare'
  | 'arcade-cheer'
  | 'random'

export type FairnessDistributionEntry = {
  user: User
  overallCount: number
  choreCount: number
  weight: number
  chance: number
}

export type PersistedState = {
  users: User[]
  chores: Chore[]
  assignments: Assignment[]
  assignmentHistory: DatedAssignment[]
  historyCounts: HistoryStats
  choreHistoryCounts: ChoreHistoryStats
  battleUserIdsThisRound: string[]
  resultSoundPreference: ResultSoundPreference
}

export type AssignmentRow = Assignment & {
  choreName: string
  userName: string
}
