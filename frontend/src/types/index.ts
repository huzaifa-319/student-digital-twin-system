export type IconName =
  | 'grid'
  | 'students'
  | 'book'
  | 'calendar'
  | 'clipboard'
  | 'check'
  | 'award'
  | 'twin'
  | 'chart'
  | 'sparkle'
  | 'users'
  | 'settings'
  | 'search'
  | 'bell'
  | 'plus'
  | 'download'
  | 'more'
  | 'arrow'
  | 'trend'
  | 'clock'
  | 'alert'
  | 'chevron'
  | 'menu'
  | 'logout'
  | 'edit'
  | 'trash'
  | 'filter'
  | 'x'
  | 'mail'

export type PageName =
  | 'Overview'
  | 'Students'
  | 'Courses'
  | 'Semesters'
  | 'Enrollments'
  | 'Attendance'
  | 'Examinations'
  | 'Digital Twin'
  | 'Analytics'
  | 'Recommendations'
  | 'Simulator'
  | 'User Management'
  | 'Settings'

export type NavItem = readonly [PageName, IconName]

export type RiskLevel = 'Low' | 'Medium' | 'High'

export type Student = {
  id: string
  mongoId?: string
  name: string
  email: string
  program: string
  year: string
  gpa: number
  attendance: number
  risk: RiskLevel
  initials: string
  color: string
}

export type CourseRow = readonly [string, string, string, string, string, string]

export type UserRow = {
  initials: string
  avatarSrc?: string
  name: string
  email: string
  role: 'System Administrator' | 'Teacher' | 'Student'
  department: string
  lastActive: string
  color: string
}
