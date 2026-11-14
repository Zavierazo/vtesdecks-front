export interface ApiAchievementTier {
  id: string
  threshold: number
  points?: number
  earned: boolean
  earnedDate?: Date
  historical?: boolean
}

export interface ApiAchievementFamily {
  id: string
  icon: string
  progress?: number
  nextThreshold?: number
  repeatCount?: number
  earnedPoints?: number
  pointsPerOccurrence?: number | null
  tiers: ApiAchievementTier[]
  earnedDates?: Date[]
}
