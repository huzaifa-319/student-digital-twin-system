import { useRef, useState, type SubmitEvent } from 'react'
import { Avatar } from '../components/ui/Avatar'
import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { Icon } from '../components/ui/Icon'
import { PageHead } from '../components/ui/PageHead'
import { apiRequest, getStudentTwin, type Student as ApiStudent } from '../services/api'
import type { Student } from '../types'
import { StudentProfilePage } from './StudentProfilePage'

type StudentMutationResponse = {
  success: boolean
  message: string
  data: ApiStudent
}

type StudentFormValues = {
  name: string
  email: string
  studentId: string
  department: string
  semester: number
}

type StudentFormValidation =
  | { valid: true; values: StudentFormValues }
  | { valid: false; error: string }

function validateStudentForm(form: HTMLFormElement): StudentFormValidation {
  const formData = new FormData(form)
  const name = String(formData.get('name') ?? '').trim()
  const email = String(formData.get('email') ?? '').trim()
  const studentId = String(formData.get('studentId') ?? '').trim()
  const department = String(formData.get('program') ?? '').trim()
  const semesterValue = String(formData.get('semester') ?? '').trim()
  const semester = Number(semesterValue)

  if (!name || !email || !studentId || !department || !semesterValue) {
    return { valid: false, error: 'Please complete all required student fields.' }
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { valid: false, error: 'Enter a valid email address.' }
  }
  if (!Number.isFinite(semester) || !Number.isInteger(semester) || semester <= 0) {
    return { valid: false, error: 'Semester must be a positive whole number.' }
  }

  return {
    valid: true,
    values: { name, email, studentId, department, semester },
  }
}

export function StudentsPage({
  students,
  setStudents,
}: {
  students: Student[]
  setStudents: (students: Student[]) => void
}) {
  const [query, setQuery] = useState('')
  const [modal, setModal] = useState(false)
  const [selected, setSelected] = useState<Student | null>(null)
  const [editingStudent, setEditingStudent] = useState<Student | null>(null)
  const [openMenuId, setOpenMenuId] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [deletingStudentId, setDeletingStudentId] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const submissionInProgress = useRef(false)
  const deletionInProgress = useRef(false)

  const filtered = students.filter((s) =>
    `${s.name} ${s.id} ${s.program}`.toLowerCase().includes(query.toLowerCase()),
  )

  const addStudent = async (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (submissionInProgress.current) return

    const form = e.currentTarget
    const validation = validateStudentForm(form)
    if (!validation.valid) {
      setErrorMessage(validation.error)
      setSuccessMessage(null)
      return
    }
    const { name, email, studentId, department, semester } = validation.values

    submissionInProgress.current = true
    setIsSubmitting(true)
    setErrorMessage(null)
    setSuccessMessage(null)

    try {
      const response = await apiRequest<StudentMutationResponse>('/students/register', {
        method: 'POST',
        body: JSON.stringify({ name, email, studentId, department, semester }),
      })

      if (!response || !response.success || !response.data) {
        throw new Error(response?.message || 'The student registration was unsuccessful.')
      }

      const createdStudent = response.data
      let createdGpa = Number.NaN
      let createdAttendance = Number.NaN
      let createdRisk: Student['risk'] = 'N/A' as Student['risk']
      try {
        const twin = (await getStudentTwin(createdStudent._id)).data
        if (twin.academic.gpaAvailable && twin.academic.currentCgpa !== null) createdGpa = twin.academic.currentCgpa
        if (twin.attendance.attendanceRate !== null) createdAttendance = twin.attendance.attendanceRate
        if (twin.risk.level === 'LOW') createdRisk = 'Low'
        else if (twin.risk.level === 'MEDIUM') createdRisk = 'Medium'
        else if (twin.risk.level === 'HIGH') createdRisk = 'High'
      } catch {
        // A newly registered student may not have academic records yet.
      }
      const initials =
        createdStudent.name
          .split(/\s+/)
          .map((part) => part[0]?.toUpperCase() ?? '')
          .join('')
          .slice(0, 2) || 'ST'

      setStudents([
        ...students,
        {
          id: createdStudent.studentId,
          mongoId: createdStudent._id,
          name: createdStudent.name,
          email: createdStudent.email,
          program: createdStudent.department,
          year: `Semester ${createdStudent.semester}`,
          gpa: createdGpa,
          attendance: createdAttendance,
          risk: createdRisk,
          initials,
          color: '#2563eb',
        },
      ])
      form.reset()
      setModal(false)
      setSuccessMessage(response.message || 'Student registered successfully.')
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? `Unable to create student: ${error.message}`
          : 'Unable to create student. Please try again.',
      )
    } finally {
      submissionInProgress.current = false
      setIsSubmitting(false)
    }
  }

  const updateStudent = async (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (submissionInProgress.current) return

    if (!editingStudent?.mongoId) {
      setErrorMessage('Cannot update this student because its MongoDB ID is missing.')
      return
    }

    const form = e.currentTarget
    const validation = validateStudentForm(form)
    if (!validation.valid) {
      setErrorMessage(validation.error)
      setSuccessMessage(null)
      return
    }
    const { name, email, studentId, department, semester } = validation.values

    submissionInProgress.current = true
    setIsSubmitting(true)
    setErrorMessage(null)
    setSuccessMessage(null)

    try {
      const response = await apiRequest<StudentMutationResponse>(
        `/students/${encodeURIComponent(editingStudent.mongoId)}`,
        {
          method: 'PUT',
          body: JSON.stringify({ name, email, studentId, department, semester }),
        },
      )

      if (!response || !response.success || !response.data) {
        throw new Error(response?.message || 'The student update was unsuccessful.')
      }

      const updatedStudent: Student = {
        ...editingStudent,
        mongoId: response.data._id,
        id: response.data.studentId,
        name: response.data.name,
        email: response.data.email,
        program: response.data.department,
        year: `Semester ${response.data.semester}`,
      }
      setStudents(
        students.map((student) =>
          student.mongoId === editingStudent.mongoId ? updatedStudent : student,
        ),
      )
      form.reset()
      setModal(false)
      setEditingStudent(null)
      setSuccessMessage(response.message || 'Student updated successfully.')
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? `Unable to update student: ${error.message}`
          : 'Unable to update student. Please try again.',
      )
    } finally {
      submissionInProgress.current = false
      setIsSubmitting(false)
    }
  }

  const deleteStudent = async (student: Student) => {
    setOpenMenuId(null)
    if (!student.mongoId) {
      setErrorMessage('Cannot delete this student because its MongoDB ID is missing.')
      return
    }
    if (!window.confirm(`Delete ${student.name}? This action cannot be undone.`)) return
    if (deletionInProgress.current) return

    deletionInProgress.current = true
    setDeletingStudentId(student.mongoId)
    setErrorMessage(null)
    setSuccessMessage(null)

    try {
      const response = await apiRequest<StudentMutationResponse>(
        `/students/${encodeURIComponent(student.mongoId)}`,
        { method: 'DELETE' },
      )

      if (response !== undefined && !response.success) {
        throw new Error(response.message || 'The student deletion was unsuccessful.')
      }

      setStudents(students.filter((current) => current.mongoId !== student.mongoId))
      setSuccessMessage(response?.message || 'Student deleted successfully.')
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? `Unable to delete student: ${error.message}`
          : 'Unable to delete student. Please try again.',
      )
    } finally {
      deletionInProgress.current = false
      setDeletingStudentId(null)
    }
  }

  const openAddStudent = () => {
    setEditingStudent(null)
    setErrorMessage(null)
    setSuccessMessage(null)
    setModal(true)
  }

  const closeModal = () => {
    setModal(false)
    setEditingStudent(null)
    setErrorMessage(null)
  }

  if (selected) return <StudentProfilePage student={selected} back={() => setSelected(null)} />

  return (
    <>
      <PageHead title="Students" sub="Manage student records, academic profiles, and progress.">
        <Button icon="download" secondary>
          Export CSV
        </Button>
        <Button icon="plus" onClick={openAddStudent}>
          Add student
        </Button>
      </PageHead>
      {successMessage && <p role="status">{successMessage}</p>}
      {!modal && errorMessage && <p role="alert">{errorMessage}</p>}
      {deletingStudentId && <p role="status">Deleting student...</p>}
      <div className="card table-card">
        <div className="table-toolbar">
          <div className="search-field">
            <Icon name="search" size={17} />
            <input
              placeholder="Search by name, ID, or program..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <Button icon="filter" secondary>
            Filters
          </Button>
          <select>
            <option>All programs</option>
            <option>Computer Science</option>
            <option>Data Science</option>
          </select>
        </div>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Student</th>
                <th>Student ID</th>
                <th>Program</th>
                <th>Year</th>
                <th>GPA</th>
                <th>Attendance</th>
                <th>Risk status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {filtered.map((s) => (
                <tr key={s.id} onClick={() => setSelected(s)}>
                  <td>
                    <div className="person">
                      <Avatar initials={s.initials} color={s.color} small />
                      <div>
                        <b>{s.name}</b>
                        <small>{s.email}</small>
                      </div>
                    </div>
                  </td>
                  <td className="mono">{s.id}</td>
                  <td>{s.program}</td>
                  <td>{s.year}</td>
                  <td>
                    {Number.isFinite(s.gpa) ? <b>{s.gpa.toFixed(2)}</b> : 'Not available'}
                  </td>
                  <td>
                    {Number.isFinite(s.attendance) ? (
                      <span className={s.attendance < 80 ? 'negative' : ''}>{s.attendance}%</span>
                    ) : (
                      'Not available'
                    )}
                  </td>
                  <td>
                    {s.risk === 'Low' || s.risk === 'Medium' || s.risk === 'High' ? (
                      <Badge tone={s.risk.toLowerCase()}>{s.risk}</Badge>
                    ) : (
                      'Not available'
                    )}
                  </td>
                  <td>
                    <div className="profile-wrap">
                      <button
                        type="button"
                        className="icon-btn"
                        aria-label={`Actions for ${s.name}`}
                        aria-expanded={openMenuId === (s.mongoId ?? s.id)}
                        onClick={(event) => {
                          event.stopPropagation()
                          const menuId = s.mongoId ?? s.id
                          setOpenMenuId(openMenuId === menuId ? null : menuId)
                        }}
                      >
                        <Icon name="more" />
                      </button>
                      {openMenuId === (s.mongoId ?? s.id) && (
                        <div className="profile-menu" style={{ top: '100%', zIndex: 5 }}>
                          <button
                            type="button"
                            onClick={(event) => {
                              event.stopPropagation()
                              setOpenMenuId(null)
                              if (!s.mongoId) {
                                setErrorMessage(
                                  'Cannot edit this student because its MongoDB ID is missing.',
                                )
                                return
                              }
                              setErrorMessage(null)
                              setSuccessMessage(null)
                              setEditingStudent(s)
                              setModal(true)
                            }}
                          >
                            <Icon name="edit" size={14} />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={(event) => {
                              event.stopPropagation()
                              void deleteStudent(s)
                            }}
                          >
                            <Icon name="trash" size={14} />
                            Delete
                          </button>
                        </div>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="pagination">
          <span>Showing {filtered.length} of 12,486 students</span>
          <div>
            <button disabled>Previous</button>
            <button className="active">1</button>
            <button>2</button>
            <button>3</button>
            <button>Next</button>
          </div>
        </div>
      </div>
      {modal && (
        <div className="modal-backdrop">
          <form
            className="modal"
            noValidate
            onSubmit={editingStudent ? updateStudent : addStudent}
          >
            <div className="modal-head">
              <div>
                <h2>{editingStudent ? 'Edit student' : 'Add new student'}</h2>
                <p>
                  {editingStudent
                    ? 'Update the student record.'
                    : 'Create a student record for the current intake.'}
                </p>
              </div>
              <button type="button" onClick={closeModal} disabled={isSubmitting}>
                <Icon name="x" />
              </button>
            </div>
            {errorMessage && <p role="alert">{errorMessage}</p>}
            {isSubmitting && (
              <p role="status">{editingStudent ? 'Saving student...' : 'Creating student...'}</p>
            )}
            <label>
              Full name
              <input
                name="name"
                required
                defaultValue={editingStudent?.name}
                placeholder="e.g. Ayesha Siddiqui"
              />
            </label>
            <label>
              University email
              <input
                name="email"
                type="email"
                required
                defaultValue={editingStudent?.email}
                placeholder="ayesha@qau.edu.pk"
              />
            </label>
            <label>
              Student ID
              <input
                name="studentId"
                required
                defaultValue={editingStudent?.id}
                placeholder="e.g. CS-2024-001"
              />
            </label>
            <label>
              Academic program
              <select
                name="program"
                required
                defaultValue={editingStudent?.program ?? 'Computer Science'}
              >
                {editingStudent &&
                  ![
                    'Computer Science',
                    'Data Science',
                    'Cybersecurity',
                    'Software Engineering',
                  ].includes(editingStudent.program) && (
                    <option value={editingStudent.program}>{editingStudent.program}</option>
                  )}
                <option>Computer Science</option>
                <option>Data Science</option>
                <option>Cybersecurity</option>
                <option>Software Engineering</option>
              </select>
            </label>
            <label>
              Semester
              <input
                name="semester"
                type="number"
                min="1"
                step="1"
                required
                defaultValue={
                  editingStudent?.year.match(/^Semester (\d+)$/)?.[1] ?? ''
                }
              />
            </label>
            <div className="modal-actions">
              <Button secondary type="button" onClick={closeModal}>
                Cancel
              </Button>
              <button className="btn" type="submit" disabled={isSubmitting}>
                <Icon name={editingStudent ? 'edit' : 'plus'} size={16} />{' '}
                {isSubmitting
                  ? editingStudent
                    ? 'Saving...'
                    : 'Creating...'
                  : editingStudent
                    ? 'Save changes'
                    : 'Create student'}
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  )
}
