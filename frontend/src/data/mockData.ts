import umerImg from '../umer.jpeg'
import type { CourseRow, NavItem, Student, UserRow } from '../types'

export const nav: readonly NavItem[] = [
  ['Overview', 'grid'],
  ['Students', 'students'],
  ['Courses', 'book'],
  ['Semesters', 'calendar'],
  ['Enrollments', 'clipboard'],
  ['Attendance', 'check'],
  ['Examinations', 'award'],
  ['Digital Twin', 'twin'],
  ['Analytics', 'chart'],
  ['Recommendations', 'sparkle'],
  ['User Management', 'users'],
  ['Settings', 'settings'],
] as const

export const initialStudents: Student[] = [
  { id: 'STU-2024-001', name: 'Huzaifa Ahmad', email: 'huzaifa.ahmad@qau.edu.pk', program: 'Computer Science', year: 'Year 3', gpa: 3.82, attendance: 94, risk: 'Low', initials: 'HA', color: '#4f46e5' },
  { id: 'STU-2024-002', name: 'Hamad Khan', email: 'hamad.khan@qau.edu.pk', program: 'Data Science', year: 'Year 2', gpa: 2.41, attendance: 72, risk: 'High', initials: 'HK', color: '#ea580c' },
  { id: 'STU-2024-003', name: 'Muneeb Hassan', email: 'muneeb.hassan@qau.edu.pk', program: 'Computer Science', year: 'Year 4', gpa: 3.64, attendance: 89, risk: 'Low', initials: 'MH', color: '#0891b2' },
  { id: 'STU-2024-004', name: 'Waqas Ahmad', email: 'waqas.ahmad@qau.edu.pk', program: 'Cybersecurity', year: 'Year 2', gpa: 2.88, attendance: 78, risk: 'Medium', initials: 'WA', color: '#7c3aed' },
  { id: 'STU-2024-005', name: 'Olivia Thompson', email: 'olivia.thompson@qau.edu.pk', program: 'Information Systems', year: 'Year 3', gpa: 3.45, attendance: 91, risk: 'Low', initials: 'OT', color: '#db2777' },
  { id: 'STU-2024-006', name: 'Liam Brown', email: 'liam.brown@qau.edu.pk', program: 'Software Engineering', year: 'Year 1', gpa: 2.67, attendance: 81, risk: 'Medium', initials: 'LB', color: '#059669' },
]

export const courses: readonly CourseRow[] = [
  ['CS301', 'Advanced Algorithms', 'Computer Science', '4', 'Dr. Robert Kim', '48'],
  ['CS315', 'Database Systems', 'Computer Science', '3', 'Prof. Elena Rossi', '52'],
  ['DS220', 'Applied Data Analytics', 'Data Science', '4', 'Dr. Marcus Lee', '44'],
  ['CY240', 'Network Security', 'Cybersecurity', '3', 'Dr. Sarah Khan', '39'],
  ['SE310', 'Software Architecture', 'Software Engineering', '3', 'Prof. James Wilson', '47'],
]

export const systemUsers: readonly UserRow[] = [
  { initials: 'UR', avatarSrc: umerImg, name: 'Dr. Umer Rashid', email: 'umer.rashid@qau.edu.pk', role: 'System Administrator', department: 'Academic Affairs', lastActive: 'Just now', color: '#142b4a' },
  { initials: 'RK', name: 'Robert Kim', email: 'robert.kim@qau.edu.pk', role: 'Teacher', department: 'Computer Science', lastActive: '12 min ago', color: '#2563eb' },
  { initials: 'ER', name: 'Elena Rossi', email: 'elena.rossi@qau.edu.pk', role: 'Teacher', department: 'Computer Science', lastActive: '1 hour ago', color: '#7c3aed' },
  { initials: 'HA', name: 'Huzaifa Ahmad', email: 'huzaifa.ahmad@qau.edu.pk', role: 'Student', department: 'Computer Science', lastActive: '2 hours ago', color: '#4f46e5' },
  { initials: 'SK', name: 'Sarah Khan', email: 'sarah.khan@qau.edu.pk', role: 'Teacher', department: 'Cybersecurity', lastActive: 'Yesterday', color: '#0891b2' },
]
