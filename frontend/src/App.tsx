import { useMemo, useState, type ReactNode, type SubmitEvent } from 'react'
import umerImg from './umer.jpeg'

type IconName =
  | 'grid' | 'students' | 'book' | 'calendar' | 'clipboard' | 'check' | 'award'
  | 'twin' | 'chart' | 'sparkle' | 'users' | 'settings' | 'search' | 'bell'
  | 'plus' | 'download' | 'more' | 'arrow' | 'trend' | 'clock' | 'alert'
  | 'chevron' | 'menu' | 'logout' | 'edit' | 'trash' | 'filter' | 'x' | 'mail'

const paths: Record<IconName, ReactNode> = {
  grid: <><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></>,
  students: <><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></>,
  book: <><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></>,
  calendar: <><rect x="3" y="4" width="18" height="17" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></>,
  clipboard: <><path d="M9 5H6a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-3"/><rect x="9" y="2" width="6" height="6" rx="2"/></>,
  check: <><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></>,
  award: <><circle cx="12" cy="8" r="6"/><path d="M8.2 13 7 22l5-3 5 3-1.2-9"/></>,
  twin: <><circle cx="12" cy="8" r="5"/><path d="M4 22a8 8 0 0 1 16 0"/><path d="M18.5 4.5 21 2m-1 5h3"/></>,
  chart: <><path d="M3 3v18h18"/><path d="m7 16 4-5 4 3 5-8"/></>,
  sparkle: <><path d="m12 3-1.4 3.6L7 8l3.6 1.4L12 13l1.4-3.6L17 8l-3.6-1.4z"/><path d="m5 15-.8 2.2L2 18l2.2.8L5 21l.8-2.2L8 18l-2.2-.8zM19 14l-.7 1.3L17 16l1.3.7L19 18l.7-1.3L21 16l-1.3-.7z"/></>,
  users: <><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-4-4h-1"/></>,
  settings: <><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.88l.06.06-2.83 2.83-.06-.06A1.7 1.7 0 0 0 15 19.4a1.7 1.7 0 0 0-1 .6 1.7 1.7 0 0 0-.4 1.1V21h-4v-.09A1.7 1.7 0 0 0 8.6 19.4a1.7 1.7 0 0 0-1.88.34l-.06.06-2.83-2.83.06-.06A1.7 1.7 0 0 0 4.6 15a1.7 1.7 0 0 0-1.6-1H3v-4h.09A1.7 1.7 0 0 0 4.6 9a1.7 1.7 0 0 0-.34-1.88L4.2 7.06l2.83-2.83.06.06A1.7 1.7 0 0 0 9 4.6a1.7 1.7 0 0 0 1-1.6V3h4v.09A1.7 1.7 0 0 0 15 4.6a1.7 1.7 0 0 0 1.88-.34l.06-.06 2.83 2.83-.06.06A1.7 1.7 0 0 0 19.4 9a1.7 1.7 0 0 0 1.6 1h.09v4H21a1.7 1.7 0 0 0-1.6 1z"/></>,
  search: <><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></>,
  bell: <><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/></>,
  plus: <path d="M12 5v14M5 12h14"/>, download: <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>,
  more: <><circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/></>,
  arrow: <path d="m9 18 6-6-6-6"/>, trend: <path d="m3 17 6-6 4 4 8-8M15 7h6v6"/>,
  clock: <><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>,
  alert: <><path d="M10.3 2.9 1.8 17a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 2.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/></>,
  chevron: <path d="m6 9 6 6 6-6"/>, menu: <path d="M4 6h16M4 12h16M4 18h16"/>,
  logout: <><path d="M10 17l5-5-5-5M15 12H3"/><path d="M14 3h5a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-5"/></>,
  edit: <><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4z"/></>,
  trash: <><path d="M3 6h18M8 6V4h8v2M19 6l-1 15H6L5 6M10 11v6M14 11v6"/></>,
  filter: <path d="M4 5h16l-6 7v5l-4 2v-7z"/>, x: <path d="M18 6 6 18M6 6l12 12"/>,
  mail: <><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></>,
}

function Icon({ name, size = 18 }: { name: IconName; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{paths[name]}</svg>
}

const nav = [
  ['Overview', 'grid'], ['Students', 'students'], ['Courses', 'book'], ['Semesters', 'calendar'],
  ['Enrollments', 'clipboard'], ['Attendance', 'check'], ['Examinations', 'award'], ['Digital Twin', 'twin'],
  ['Analytics', 'chart'], ['Recommendations', 'sparkle'], ['User Management', 'users'], ['Settings', 'settings'],
] as const

type Student = { id: string; name: string; email: string; program: string; year: string; gpa: number; attendance: number; risk: 'Low' | 'Medium' | 'High'; initials: string; color: string }
const initialStudents: Student[] = [
  { id: 'STU-2024-001', name: 'Huzaifa Ahmad', email: 'huzaifa.ahmad@qau.edu.pk', program: 'Computer Science', year: 'Year 3', gpa: 3.82, attendance: 94, risk: 'Low', initials: 'HA', color: '#4f46e5' },
  { id: 'STU-2024-002', name: 'Hamad Khan', email: 'hamad.khan@qau.edu.pk', program: 'Data Science', year: 'Year 2', gpa: 2.41, attendance: 72, risk: 'High', initials: 'HK', color: '#ea580c' },
  { id: 'STU-2024-003', name: 'Muneeb Hassan', email: 'muneeb.hassan@qau.edu.pk', program: 'Computer Science', year: 'Year 4', gpa: 3.64, attendance: 89, risk: 'Low', initials: 'MH', color: '#0891b2' },
  { id: 'STU-2024-004', name: 'Waqas Ahmad', email: 'waqas.ahmad@qau.edu.pk', program: 'Cybersecurity', year: 'Year 2', gpa: 2.88, attendance: 78, risk: 'Medium', initials: 'WA', color: '#7c3aed' },
  { id: 'STU-2024-005', name: 'Olivia Thompson', email: 'olivia.thompson@qau.edu.pk', program: 'Information Systems', year: 'Year 3', gpa: 3.45, attendance: 91, risk: 'Low', initials: 'OT', color: '#db2777' },
  { id: 'STU-2024-006', name: 'Liam Brown', email: 'liam.brown@qau.edu.pk', program: 'Software Engineering', year: 'Year 1', gpa: 2.67, attendance: 81, risk: 'Medium', initials: 'LB', color: '#059669' },
]

const courses = [
  ['CS301', 'Advanced Algorithms', 'Computer Science', '4', 'Dr. Robert Kim', '48'],
  ['CS315', 'Database Systems', 'Computer Science', '3', 'Prof. Elena Rossi', '52'],
  ['DS220', 'Applied Data Analytics', 'Data Science', '4', 'Dr. Marcus Lee', '44'],
  ['CY240', 'Network Security', 'Cybersecurity', '3', 'Dr. Sarah Khan', '39'],
  ['SE310', 'Software Architecture', 'Software Engineering', '3', 'Prof. James Wilson', '47'],
]

function Avatar({ initials, color = '#2563eb', small = false, src, alt }: { initials: string; color?: string; small?: boolean; src?: string; alt?: string }) {
  if (src) return <img className={`avatar ${small ? 'avatar-sm' : ''}`} src={src} alt={alt ?? initials} width={small ? 34 : 56} height={small ? 34 : 56} style={{ display: 'block', objectFit: 'cover' }} />
  return <span className={`avatar ${small ? 'avatar-sm' : ''}`} style={{ background: color }}>{initials}</span>
}
function Badge({ children, tone = 'blue' }: { children: ReactNode; tone?: string }) {
  return <span className={`badge badge-${tone}`}>{children}</span>
}
function PageHead({ title, sub, children }: { title: string; sub: string; children?: ReactNode }) {
  return <div className="page-head"><div><h1>{title}</h1><p>{sub}</p></div><div className="head-actions">{children}</div></div>
}
function Button({ children, icon, secondary = false, type, onClick }: { children: ReactNode; icon?: IconName; secondary?: boolean; type?: 'button' | 'submit' | 'reset'; onClick?: () => void }) {
  return <button type={type} className={`btn ${secondary ? 'btn-secondary' : ''}`} onClick={onClick}>{icon && <Icon name={icon} size={16}/>} {children}</button>
}
function Metric({ label, value, change, icon, tone }: { label: string; value: string; change: string; icon: IconName; tone: string }) {
  return <div className="card metric"><div className={`metric-icon ${tone}`}><Icon name={icon} size={21}/></div><div className="metric-top"><span>{label}</span><button><Icon name="more" size={17}/></button></div><strong>{value}</strong><p><span className={change.startsWith('+') ? 'positive' : change.startsWith('-') ? 'negative' : ''}>{change}</span> vs last semester</p></div>
}
function LineChart({ variant = 'blue' }: { variant?: 'blue' | 'green' }) {
  const pts = variant === 'blue' ? '0,96 50,82 100,88 150,57 200,66 250,37 300,42 350,18 400,28 450,10' : '0,80 50,70 100,75 150,55 200,60 250,40 300,42 350,27 400,30 450,20'
  return <div className="line-chart"><div className="y-labels"><span>4.0</span><span>3.5</span><span>3.0</span><span>2.5</span></div><svg viewBox="0 0 450 115" preserveAspectRatio="none"><defs><linearGradient id={`grad-${variant}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={variant === 'blue' ? '#2563eb' : '#10b981'} stopOpacity=".22"/><stop offset="1" stopColor={variant === 'blue' ? '#2563eb' : '#10b981'} stopOpacity="0"/></linearGradient></defs><path d={`M${pts.replaceAll(' ', ' L')} L450,115 L0,115Z`} fill={`url(#grad-${variant})`} stroke="none"/><polyline points={pts} fill="none" stroke={variant === 'blue' ? '#2563eb' : '#10b981'} strokeWidth="3" vectorEffect="non-scaling-stroke"/>{pts.split(' ').map((p,i) => { const [x,y]=p.split(','); return <circle key={i} cx={x} cy={y} r="3.5" fill="white" stroke={variant === 'blue' ? '#2563eb' : '#10b981'} strokeWidth="2"/>})}</svg><div className="x-labels"><span>Fall '22</span><span>Spring '23</span><span>Fall '23</span><span>Spring '24</span><span>Fall '24</span></div></div>
}
function Donut({ value, label, color = '#2563eb' }: { value: number; label: string; color?: string }) {
  return <div className="donut-wrap"><div className="donut" style={{ background: `conic-gradient(${color} ${value * 3.6}deg, #eef2f7 0)` }}><div><strong>{value}%</strong><span>{label}</span></div></div></div>
}

function Overview({ go }: { go: (s: string) => void }) {
  return <><PageHead title="Good morning, Dr. Umer Rashid" sub="Here’s what’s happening across Quaid-i-Azam University, Islamabad today."><Button icon="download" secondary>Export report</Button><Button icon="plus" onClick={() => go('Students')}>Add student</Button></PageHead>
    <div className="metrics-grid"><Metric label="Total students" value="12,486" change="+8.2%" icon="students" tone="blue"/><Metric label="Average GPA" value="3.42" change="+0.18" icon="award" tone="purple"/><Metric label="Avg. attendance" value="87.6%" change="+2.4%" icon="check" tone="green"/><Metric label="At-risk students" value="284" change="-12.5%" icon="alert" tone="orange"/></div>
    <div className="grid-2 wide-left">
      <section className="card panel"><div className="panel-title"><div><h3>Academic performance</h3><p>Average GPA across all departments</p></div><select><option>Last 5 semesters</option></select></div><LineChart/></section>
      <section className="card panel"><div className="panel-title"><div><h3>Risk distribution</h3><p>Current student risk levels</p></div><button><Icon name="more"/></button></div><div className="risk-donut"><Donut value={72} label="Low risk"/><div className="legend"><p><i className="low"/>Low risk <b>8,991</b></p><p><i className="medium"/>Medium risk <b>3,211</b></p><p><i className="high"/>High risk <b>284</b></p></div></div></section>
    </div>
    <div className="grid-2">
      <section className="card panel"><div className="panel-title"><div><h3>Enrollment by faculty</h3><p>Active students this semester</p></div><button className="text-btn">View analytics <Icon name="arrow" size={14}/></button></div>
        {[['Engineering & Technology',78,'3,824'],['Business & Economics',63,'2,971'],['Arts & Humanities',48,'2,104'],['Natural Sciences',39,'1,856'],['Health Sciences',31,'1,731']].map(x=><div className="progress-row" key={x[0]}><span>{x[0]}</span><div><i style={{width:`${x[1]}%`}}/></div><b>{x[2]}</b></div>)}
      </section>
      <section className="card panel"><div className="panel-title"><div><h3>Recent activity</h3><p>Latest system updates</p></div><button className="text-btn">View all</button></div>
        {[['check','Examination results published','CS301 · Advanced Algorithms','12 min ago','green'],['students','34 new students enrolled','Spring 2025 intake','1 hr ago','blue'],['alert','Risk status changed','Hamad Khan moved to High Risk','2 hrs ago','orange'],['book','Course schedule updated','Data Analytics · Room B204','4 hrs ago','purple']].map((x,i)=><div className="activity" key={i}><span className={`activity-icon ${x[4]}`}><Icon name={x[0] as IconName} size={16}/></span><div><b>{x[1]}</b><small>{x[2]}</small></div><time>{x[3]}</time></div>)}
      </section>
    </div>
  </>
}

function Students({ students, setStudents }: { students: Student[]; setStudents: (s: Student[]) => void }) {
  const [query, setQuery] = useState('')
  const [modal, setModal] = useState(false)
  const [selected, setSelected] = useState<Student | null>(null)
  const filtered = students.filter(s => `${s.name} ${s.id} ${s.program}`.toLowerCase().includes(query.toLowerCase()))
  const addStudent = (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault()
    const fd = new FormData(e.currentTarget)
    const name = String(fd.get('name'))
    setStudents([...students, { id:`STU-2025-${String(students.length+1).padStart(3,'0')}`, name, email:String(fd.get('email')), program:String(fd.get('program')), year:'Year 1', gpa:0, attendance:100, risk:'Low', initials:name.split(' ').map(x=>x[0]).join('').slice(0,2), color:'#2563eb' }])
    setModal(false)
  }
  if (selected) return <StudentProfile student={selected} back={() => setSelected(null)}/>
  return <><PageHead title="Students" sub="Manage student records, academic profiles, and progress."><Button icon="download" secondary>Export CSV</Button><Button icon="plus" onClick={()=>setModal(true)}>Add student</Button></PageHead>
    <div className="card table-card"><div className="table-toolbar"><div className="search-field"><Icon name="search" size={17}/><input placeholder="Search by name, ID, or program..." value={query} onChange={e=>setQuery(e.target.value)}/></div><Button icon="filter" secondary>Filters</Button><select><option>All programs</option><option>Computer Science</option><option>Data Science</option></select></div>
      <div className="table-scroll"><table><thead><tr><th>Student</th><th>Student ID</th><th>Program</th><th>Year</th><th>GPA</th><th>Attendance</th><th>Risk status</th><th/></tr></thead><tbody>
        {filtered.map(s=><tr key={s.id} onClick={()=>setSelected(s)}><td><div className="person"><Avatar initials={s.initials} color={s.color} small/><div><b>{s.name}</b><small>{s.email}</small></div></div></td><td className="mono">{s.id}</td><td>{s.program}</td><td>{s.year}</td><td><b>{s.gpa.toFixed(2)}</b></td><td><span className={s.attendance < 80 ? 'negative' : ''}>{s.attendance}%</span></td><td><Badge tone={s.risk.toLowerCase()}>{s.risk}</Badge></td><td><button className="icon-btn"><Icon name="more"/></button></td></tr>)}
      </tbody></table></div><div className="pagination"><span>Showing {filtered.length} of 12,486 students</span><div><button disabled>Previous</button><button className="active">1</button><button>2</button><button>3</button><button>Next</button></div></div>
    </div>
    {modal && <div className="modal-backdrop"><form className="modal" onSubmit={addStudent}><div className="modal-head"><div><h2>Add new student</h2><p>Create a student record for the current intake.</p></div><button type="button" onClick={()=>setModal(false)}><Icon name="x"/></button></div><label>Full name<input name="name" required placeholder="e.g. Ayesha Siddiqui"/></label><label>University email<input name="email" type="email" required placeholder="ayesha@qau.edu.pk"/></label><label>Academic program<select name="program"><option>Computer Science</option><option>Data Science</option><option>Cybersecurity</option><option>Software Engineering</option></select></label><div className="modal-actions"><Button secondary type="button" onClick={()=>setModal(false)}>Cancel</Button><Button icon="plus">Create student</Button></div></form></div>}
  </>
}

function StudentProfile({ student:s, back }: { student:Student; back:()=>void }) {
  return <><button className="back-btn" onClick={back}>‹ Back to students</button><div className="profile-hero card"><div className="profile-main"><Avatar initials={s.initials} color={s.color}/><div><span className="eyebrow">{s.id}</span><h1>{s.name}</h1><p>{s.program} · {s.year} · {s.email}</p></div></div><Button icon="edit" secondary>Edit profile</Button></div>
    <div className="metrics-grid three"><Metric label="Cumulative GPA" value={s.gpa.toFixed(2)} change="+0.14" icon="award" tone="purple"/><Metric label="Attendance rate" value={`${s.attendance}%`} change="+1.8%" icon="check" tone="green"/><Metric label="Credits completed" value="84 / 120" change="70% complete" icon="book" tone="blue"/></div>
    <div className="grid-2 wide-left"><section className="card panel"><div className="panel-title"><div><h3>GPA history</h3><p>Semester-wise academic performance</p></div><Badge tone="low">On track</Badge></div><LineChart/></section><section className="card panel"><h3>Academic details</h3><div className="details"><p><span>Academic advisor</span><b>Dr. Sarah Mitchell</b></p><p><span>Current semester</span><b>Spring 2025</b></p><p><span>Enrollment status</span><Badge tone="low">Active</Badge></p><p><span>Expected graduation</span><b>May 2026</b></p></div></section></div>
  </>
}

function Courses() {
  return <><PageHead title="Course Management" sub="Create, organize, and manage the university course catalog."><Button icon="download" secondary>Import courses</Button><Button icon="plus">Add course</Button></PageHead>
    <div className="stats-strip card"><div><small>Active courses</small><b>284</b></div><div><small>Departments</small><b>18</b></div><div><small>Total enrollments</small><b>8,492</b></div><div><small>Avg. class size</small><b>42</b></div></div>
    <div className="card table-card"><div className="table-toolbar"><div className="search-field"><Icon name="search" size={17}/><input placeholder="Search courses..."/></div><select><option>All departments</option></select><select><option>Spring 2025</option></select></div><table><thead><tr><th>Course</th><th>Department</th><th>Credits</th><th>Instructor</th><th>Students</th><th>Status</th><th>Actions</th></tr></thead><tbody>{courses.map(c=><tr key={c[0]}><td><div className="course-name"><span><Icon name="book"/></span><div><b>{c[1]}</b><small>{c[0]}</small></div></div></td><td>{c[2]}</td><td>{c[3]} credits</td><td>{c[4]}</td><td>{c[5]} / 60</td><td><Badge tone="low">Active</Badge></td><td><div className="action-icons"><button><Icon name="edit" size={16}/></button><button><Icon name="trash" size={16}/></button></div></td></tr>)}</tbody></table></div>
  </>
}

function Semesters({ enrollment = false }: { enrollment?: boolean }) {
  return <><PageHead title={enrollment ? 'Course Enrollment' : 'Semester Management'} sub={enrollment ? 'Review and manage student course registrations.' : 'Configure academic terms, dates, and enrollment periods.'}><Button icon="plus">{enrollment ? 'New enrollment' : 'Create semester'}</Button></PageHead>
    {!enrollment && <div className="semester-banner"><div><Badge tone="blue">CURRENT SEMESTER</Badge><h2>Spring 2025</h2><p>January 13 — May 16, 2025</p></div><div className="semester-count"><span>Instruction week</span><b>9 <small>of 16</small></b><div><i style={{width:'56%'}}/></div></div><Button secondary>Manage semester</Button></div>}
    <div className="card table-card"><div className="table-toolbar"><div className="search-field"><Icon name="search" size={17}/><input placeholder={enrollment ? 'Search student or course...' : 'Search semesters...'}/></div><Button icon="filter" secondary>Filters</Button></div>
      {enrollment ? <table><thead><tr><th>Student</th><th>Course</th><th>Enrolled on</th><th>Type</th><th>Status</th><th/></tr></thead><tbody>{initialStudents.slice(0,5).map((s,i)=><tr key={s.id}><td><div className="person"><Avatar initials={s.initials} color={s.color} small/><div><b>{s.name}</b><small>{s.id}</small></div></div></td><td><b>{courses[i][0]}</b> · {courses[i][1]}</td><td>Jan {8+i}, 2025</td><td>Core course</td><td><Badge tone="low">Enrolled</Badge></td><td><Icon name="more"/></td></tr>)}</tbody></table> :
      <div className="semester-list">{[['Spring 2025','Jan 13 — May 16, 2025','In progress','blue'],['Fall 2024','Aug 26 — Dec 20, 2024','Completed','low'],['Summer 2024','May 27 — Aug 2, 2024','Completed','low'],['Spring 2024','Jan 15 — May 17, 2024','Completed','low']].map((x,i)=><div className="semester-row" key={x[0]}><span className="semester-icon"><Icon name="calendar"/></span><div><h3>{x[0]} {i===0&&<small>Current</small>}</h3><p>{x[1]}</p></div><span>284 courses</span><span>12,486 students</span><Badge tone={x[3]}>{x[2]}</Badge><Icon name="more"/></div>)}</div>}
    </div>
  </>
}

function Attendance() {
  const [present, setPresent] = useState<Record<string,boolean>>(Object.fromEntries(initialStudents.map((s,i)=>[s.id,i!==1])))
  return <><PageHead title="Attendance" sub="Record and monitor daily student attendance."><Button icon="download" secondary>Attendance report</Button><Button icon="check">Save attendance</Button></PageHead>
    <div className="class-selector card"><div><label>Course<select><option>CS301 · Advanced Algorithms</option><option>CS315 · Database Systems</option></select></label><label>Date<input type="date" defaultValue="2025-03-12"/></label><label>Session<select><option>Lecture · 10:00 AM</option></select></label></div><div><span>Class attendance</span><strong>{Math.round(Object.values(present).filter(Boolean).length/initialStudents.length*100)}%</strong></div></div>
    <div className="card table-card"><div className="table-toolbar"><div><h3>Attendance register</h3><p>48 enrolled students · Wednesday, March 12</p></div><Button secondary onClick={()=>setPresent(Object.fromEntries(initialStudents.map(s=>[s.id,true])))}>Mark all present</Button></div><table><thead><tr><th>Student</th><th>Previous attendance</th><th>Status</th><th>Note</th></tr></thead><tbody>{initialStudents.map(s=><tr key={s.id}><td><div className="person"><Avatar initials={s.initials} color={s.color} small/><div><b>{s.name}</b><small>{s.id}</small></div></div></td><td><b>{s.attendance}%</b></td><td><div className="segment"><button className={present[s.id]?'on present':''} onClick={()=>setPresent({...present,[s.id]:true})}>Present</button><button className={!present[s.id]?'on absent':''} onClick={()=>setPresent({...present,[s.id]:false})}>Absent</button></div></td><td><input className="note-input" placeholder="Add a note..."/></td></tr>)}</tbody></table></div>
  </>
}

function Examinations() {
  return <><PageHead title="Examinations & Results" sub="Manage assessments, marks, grades, and result publishing."><Button icon="download" secondary>Export results</Button><Button icon="plus">Create examination</Button></PageHead>
    <div className="metrics-grid three"><Metric label="Scheduled exams" value="42" change="Next 30 days" icon="calendar" tone="blue"/><Metric label="Results pending" value="8" change="Requires action" icon="clock" tone="orange"/><Metric label="Pass rate" value="91.4%" change="+3.2%" icon="award" tone="green"/></div>
    <div className="card table-card"><div className="table-toolbar"><div><h3>Recent examination results</h3><p>Spring 2025 assessment records</p></div><select><option>All courses</option></select></div><table><thead><tr><th>Assessment</th><th>Course</th><th>Date</th><th>Average mark</th><th>Pass rate</th><th>Status</th><th/></tr></thead><tbody>{[['Midterm Examination','CS301','Mar 04, 2025','78.4 / 100','94%','Published'],['Database Design Project','CS315','Mar 01, 2025','82.6 / 100','96%','Published'],['Statistics Quiz 2','DS220','Feb 27, 2025','74.2 / 100','88%','Published'],['Network Security Lab','CY240','Mar 10, 2025','—','—','Grading'],['Architecture Case Study','SE310','Mar 14, 2025','—','—','Scheduled']].map((x,i)=><tr key={i}><td><b>{x[0]}</b></td><td><Badge tone="blue">{x[1]}</Badge></td><td>{x[2]}</td><td><b>{x[3]}</b></td><td>{x[4]}</td><td><Badge tone={x[5]==='Published'?'low':x[5]==='Grading'?'medium':'blue'}>{x[5]}</Badge></td><td><Icon name="more"/></td></tr>)}</tbody></table></div>
  </>
}

function DigitalTwin() {
  return <><PageHead title="Student Digital Twin" sub="A unified, real-time view of each student’s academic journey."><Button icon="download" secondary>Generate report</Button></PageHead>
    <div className="twin-hero card"><div className="twin-person"><Avatar initials="HA" color="#4f46e5"/><div><span className="eyebrow">STU-2024-001</span><h2>Huzaifa Ahmad</h2><p>B.Sc. Computer Science · Year 3</p><div><Badge tone="low">Low risk</Badge><Badge tone="blue">On track</Badge></div></div></div><div className="twin-select"><span>View student</span><select><option>Huzaifa Ahmad</option><option>Hamad Khan</option><option>Muneeb Hassan</option><option>Waqas Ahmad</option></select></div></div>
    <div className="metrics-grid"><Metric label="Cumulative GPA" value="3.82" change="+0.14" icon="award" tone="purple"/><Metric label="Attendance" value="94%" change="+1.8%" icon="check" tone="green"/><Metric label="Credits earned" value="84" change="of 120 credits" icon="book" tone="blue"/><Metric label="Progress score" value="88%" change="+4.1%" icon="trend" tone="orange"/></div>
    <div className="grid-2 wide-left"><section className="card panel"><div className="panel-title"><div><h3>GPA trajectory</h3><p>Actual and predicted performance</p></div><div><Badge tone="blue">● Actual</Badge> <Badge tone="medium">● Predicted</Badge></div></div><LineChart/></section><section className="card panel"><h3>Academic progress</h3><div className="big-progress"><div><strong>70%</strong><span>Degree complete</span></div></div><div className="details compact"><p><span>Core credits</span><b>62 / 72</b></p><p><span>Elective credits</span><b>22 / 48</b></p><p><span>Expected graduation</span><b>May 2026</b></p></div></section></div>
    <section className="card panel"><div className="panel-title"><div><h3>Current course performance</h3><p>Live performance signals from enrolled courses</p></div><button className="text-btn">View full profile <Icon name="arrow" size={14}/></button></div><div className="course-grid">{courses.slice(0,4).map((c,i)=><div className="course-tile" key={c[0]}><div><span>{c[0]}</span><Badge tone={i===3?'medium':'low'}>{i===0?'A':i===1?'A-':i===2?'B+':'B'}</Badge></div><h4>{c[1]}</h4><div className="mini-progress"><i style={{width:`${[92,88,85,79][i]}%`}}/></div><small>{[92,88,85,79][i]}% overall · {i===3?'Needs attention':'Performing well'}</small></div>)}</div></section>
  </>
}

function Analytics() {
  const risks = initialStudents.filter(s=>s.risk!=='Low')
  return <><PageHead title="Analytics & Risk Detection" sub="Predictive insights to identify students who need timely support."><Button icon="download" secondary>Export insights</Button></PageHead>
    <div className="risk-summary">{[['Low risk','8,991','72%','low'],['Medium risk','3,211','26%','medium'],['High risk','284','2%','high']].map(x=><div className={`card risk-card ${x[3]}`} key={x[0]}><div><i/><span>{x[0]}</span></div><strong>{x[1]}</strong><p>{x[2]} of student population</p></div>)}</div>
    <div className="card table-card"><div className="table-toolbar"><div><h3>Students requiring attention</h3><p>Prioritized by predictive risk score</p></div><select><option>All risk levels</option><option>High risk</option></select></div><table><thead><tr><th>Student</th><th>Risk level</th><th>Key risk factors</th><th>GPA</th><th>Attendance</th><th>Trend</th><th/></tr></thead><tbody>{risks.map((s,i)=><tr key={s.id}><td><div className="person"><Avatar initials={s.initials} color={s.color} small/><div><b>{s.name}</b><small>{s.program}</small></div></div></td><td><Badge tone={s.risk.toLowerCase()}>{s.risk} risk</Badge></td><td><div className="factor-list">{s.attendance<80&&<Badge tone="high">Low attendance</Badge>}<Badge tone="medium">{s.gpa<2.6?'GPA decline':'Missing work'}</Badge></div></td><td><b>{s.gpa}</b></td><td>{s.attendance}%</td><td><span className="negative">↘ {3+i}%</span></td><td><button className="text-btn">View analysis</button></td></tr>)}</tbody></table></div>
    <div className="insight card"><span><Icon name="sparkle" size={22}/></span><div><h3>AI insight</h3><p>Students with attendance below 75% are <b>3.4× more likely</b> to experience a GPA decline. Early outreach within 7 days improves recovery outcomes by 28%.</p></div><Button secondary>View recommendations</Button></div>
  </>
}

function Recommendations() {
  return <><PageHead title="Recommendations" sub="Personalized, data-informed actions to improve student outcomes."><Button icon="sparkle">Generate recommendations</Button></PageHead>
    <div className="recommend-layout"><div className="student-mini card"><div className="person"><Avatar initials="HK" color="#ea580c"/><div><b>Hamad Khan</b><small>Data Science · Year 2</small></div></div><div className="details compact"><p><span>Risk status</span><Badge tone="high">High risk</Badge></p><p><span>Current GPA</span><b>2.41</b></p><p><span>Attendance</span><b className="negative">72%</b></p></div><select><option>Switch student</option></select></div>
      <div className="recommendations">{[
        ['alert','Priority action','Schedule academic advisor meeting','Hamad’s GPA has declined by 0.38 over two semesters. A structured academic plan can address course load and study strategies.','high'],
        ['check','Attendance','Improve attendance in DS220','Attendance in Applied Data Analytics is 64%. Attending the next five sessions would raise course attendance to 76%.','medium'],
        ['book','Study support','Join the Statistics peer study group','Performance indicates difficulty with regression analysis. The Tuesday peer group aligns with Hamad’s open schedule.','blue'],
        ['clock','Time management','Create a weekly coursework schedule','Three assignments were submitted late this month. A suggested study schedule has been prepared based on current deadlines.','purple']
      ].map((r,i)=><div className="card recommendation" key={i}><span className={`rec-icon ${r[4]}`}><Icon name={r[0] as IconName}/></span><div><Badge tone={r[4]}>{r[1]}</Badge><h3>{r[2]}</h3><p>{r[3]}</p><div><button className="text-btn">View action plan <Icon name="arrow" size={14}/></button><small>Confidence: {94-i*3}%</small></div></div></div>)}</div></div>
  </>
}

function Simulator() {
  const [marks,setMarks]=useState([88,76,91,82])
  const projected = useMemo(()=> (marks.reduce((a,b)=>a+(b>=90?4:b>=85?3.7:b>=80?3.3:b>=75?3:b>=70?2.7:b>=65?2.3:2),0)/marks.length).toFixed(2),[marks])
  return <><PageHead title="What-If GPA Simulator" sub="Explore how hypothetical course results could impact cumulative GPA."><Button secondary>Reset simulation</Button></PageHead>
    <div className="sim-layout"><section className="card panel"><div className="panel-title"><div><h3>Spring 2025 courses</h3><p>Adjust expected marks to simulate outcomes</p></div></div>{courses.slice(0,4).map((c,i)=><div className="slider-row" key={c[0]}><div><b>{c[0]} · {c[1]}</b><small>{c[3]} credits</small></div><input type="range" min="40" max="100" value={marks[i]} onChange={e=>setMarks(marks.map((m,j)=>j===i?+e.target.value:m))}/><strong>{marks[i]}% <Badge tone={marks[i]>=85?'low':marks[i]>=70?'blue':'high'}>{marks[i]>=90?'A':marks[i]>=85?'A-':marks[i]>=80?'B+':marks[i]>=75?'B':marks[i]>=70?'B-':'C'}</Badge></strong></div>)}</section>
      <section className="card simulation-result"><span className="eyebrow">PROJECTED SEMESTER GPA</span><strong>{projected}</strong><div className="gpa-change"><Icon name="trend"/> +{(+projected-3.42).toFixed(2)} from current average</div><div className="details"><p><span>Current CGPA</span><b>3.42</b></p><p><span>Projected CGPA</span><b>{(3.42+(+projected-3.42)*.22).toFixed(2)}</b></p><p><span>Credits after semester</span><b>99</b></p></div><div className="sim-note"><Icon name="sparkle"/><p>With these marks, you are on track for the <b>Dean’s List</b> this semester.</p></div></section></div>
  </>
}

function Users() {
  return <><PageHead title="User Management" sub="Manage platform access, permissions, and institutional roles."><Button icon="plus">Invite user</Button></PageHead><div className="metrics-grid three"><Metric label="Administrators" value="18" change="+2 this month" icon="settings" tone="purple"/><Metric label="Teachers" value="642" change="+14 this month" icon="users" tone="blue"/><Metric label="Student accounts" value="12,486" change="98% active" icon="students" tone="green"/></div><div className="card table-card"><div className="table-toolbar"><div className="search-field"><Icon name="search"/><input placeholder="Search users..."/></div><select><option>All roles</option><option>Admin</option><option>Teacher</option><option>Student</option></select></div><table><thead><tr><th>User</th><th>Role</th><th>Department</th><th>Last active</th><th>Status</th><th/></tr></thead><tbody>{[[umerImg,'Dr. Umer Rashid','umer.rashid@qau.edu.pk','System Administrator','Academic Affairs','Just now'],['RK','Robert Kim','robert.kim@qau.edu.pk','Teacher','Computer Science','12 min ago'],['ER','Elena Rossi','elena.rossi@qau.edu.pk','Teacher','Computer Science','1 hour ago'],['HA','Huzaifa Ahmad','huzaifa.ahmad@qau.edu.pk','Student','Computer Science','2 hours ago'],['SK','Sarah Khan','sarah.khan@qau.edu.pk','Teacher','Cybersecurity','Yesterday']].map((u,i)=><tr key={u[2]}><td><div className="person"><Avatar initials={u[0]} src={u[0]===umerImg?umerImg:undefined} alt={u[1]} color={['#142b4a','#2563eb','#7c3aed','#4f46e5','#0891b2'][i]} small/><div><b>{u[1]}</b><small>{u[2]}</small></div></div></td><td><Badge tone={u[3]==='System Administrator'?'purple':u[3]==='Teacher'?'blue':'low'}>{u[3]}</Badge></td><td>{u[4]}</td><td>{u[5]}</td><td><Badge tone="low">Active</Badge></td><td><Icon name="more"/></td></tr>)}</tbody></table></div></>
}

function Settings() {
  return <><PageHead title="Settings" sub="Configure your institution, notifications, and system preferences."/><div className="settings-layout"><aside className="card settings-nav"><button className="active">General</button><button>Academic configuration</button><button>Notifications</button><button>Security & access</button><button>Data & integrations</button></aside><section className="card settings-form"><h2>Institution settings</h2><p>Update your university’s core information and defaults.</p><div className="form-grid"><label>Institution name<input defaultValue="Quaid-i-Azam University, Islamabad"/></label><label>Institution code<input defaultValue="QAU-001"/></label><label>Contact email<input defaultValue="admin@qau.edu.pk"/></label><label>Academic year<select><option>2024–2025</option></select></label><label>Default grading scale<select><option>4.0 GPA scale</option></select></label><label>Time zone<select><option>Eastern Time (UTC−05:00)</option></select></label></div><hr/><h3>System preferences</h3><div className="toggle-row"><div><b>Automatic risk detection</b><p>Run predictive risk analysis nightly.</p></div><input type="checkbox" defaultChecked/></div><div className="toggle-row"><div><b>Email notifications</b><p>Send high-risk student alerts to advisors.</p></div><input type="checkbox" defaultChecked/></div><div className="form-actions"><Button>Save changes</Button></div></section></div></>
}

function Login({ onLogin }: { onLogin:()=>void }) {
  return <div className="login-page"><div className="login-brand"><div className="logo large"><span><Icon name="twin" size={26}/></span><div><b>SDTS</b><small>Student Digital Twin System</small></div></div><div className="login-message"><Badge tone="blue">QUAID-I-AZAM UNIVERSITY, ISLAMABAD</Badge><h1>Every student.<br/><em>Understood.</em></h1><p>Turn academic data into timely insight, personalized support, and better outcomes for every learner.</p><div className="login-quote"><p>“SDTS helps our advisors see the complete student journey and act before small challenges become barriers.”</p><div><Avatar initials="JM" color="#2563eb" small/><span><b>Dr. Julia Matthews</b><small>Dean of Academic Success</small></span></div></div></div><div className="orb orb-one"/><div className="orb orb-two"/></div><div className="login-form-wrap"><form className="login-card" onSubmit={e=>{e.preventDefault();onLogin()}}><span className="mobile-logo">SDTS</span><h2>Welcome back</h2><p>Sign in to your administration workspace.</p><label>University email<div className="input-icon"><Icon name="mail"/><input type="email" defaultValue="admin@qau.edu.pk" required/></div></label><label><span>Password <a>Forgot password?</a></span><div className="input-icon"><Icon name="settings"/><input type="password" defaultValue="password123" required/></div></label><button className="login-button">Sign in to SDTS <span>→</span></button><div className="secure-note">Protected by university single sign-on</div></form><p className="login-footer">© 2025 Quaid-i-Azam University, Islamabad · Privacy · Support</p></div></div>
}

export default function App() {
  const [loggedIn,setLoggedIn] = useState(false)
  const [page,setPage] = useState('Overview')
  const [students,setStudents] = useState(initialStudents)
  const [sidebar,setSidebar] = useState(false)
  const [profileOpen,setProfileOpen] = useState(false)
  if (!loggedIn) return <Login onLogin={()=>setLoggedIn(true)}/>
  const content = page === 'Overview' ? <Overview go={setPage}/> : page === 'Students' ? <Students students={students} setStudents={setStudents}/> : page === 'Courses' ? <Courses/> : page === 'Semesters' ? <Semesters/> : page === 'Enrollments' ? <Semesters enrollment/> : page === 'Attendance' ? <Attendance/> : page === 'Examinations' ? <Examinations/> : page === 'Digital Twin' ? <DigitalTwin/> : page === 'Analytics' ? <Analytics/> : page === 'Recommendations' ? <Recommendations/> : page === 'User Management' ? <Users/> : <Settings/>
  return <div className="app">
    <aside className={`sidebar ${sidebar?'open':''}`}><div className="logo"><span><Icon name="twin" size={21}/></span><div><b>SDTS</b><small>Quaid-i-Azam University</small></div></div><nav>{nav.map(([name,icon])=><button key={name} className={page===name?'active':''} onClick={()=>{setPage(name);setSidebar(false)}}><Icon name={icon}/><span>{name}</span>{name==='Analytics'&&<i>12</i>}</button>)}</nav><div className="sidebar-help"><span><Icon name="sparkle" size={18}/></span><b>Need help?</b><p>Visit the SDTS knowledge base.</p><button>View documentation</button></div></aside>
    {sidebar&&<button className="mobile-overlay" onClick={()=>setSidebar(false)}/>}
    <div className="main"><header><div className="header-left"><button className="menu-btn" onClick={()=>setSidebar(!sidebar)}><Icon name="menu"/></button><div className="breadcrumb"><span>SDTS</span><Icon name="arrow" size={14}/><b>{page}</b></div></div><div className="header-actions"><div className="global-search"><Icon name="search" size={17}/><input placeholder="Search anything..."/><kbd>⌘ K</kbd></div><button className="notification"><Icon name="bell"/><i/></button><div className="profile-wrap"><button className="profile-button" onClick={()=>setProfileOpen(!profileOpen)}><Avatar initials="UR" src={umerImg} alt="Dr. Umer Rashid" color="#142b4a" small/><span><b>Dr. Umer Rashid</b><small>System Administrator</small></span><Icon name="chevron" size={15}/></button>{profileOpen&&<div className="profile-menu"><button><Icon name="settings"/>Account settings</button><button onClick={()=>{setLoggedIn(false);setProfileOpen(false)}}><Icon name="logout"/>Sign out</button></div>}</div></div></header>
      <main>{page === 'Digital Twin' && <div className="subnav"><button className="active">Academic profile</button><button onClick={()=>setPage('Analytics')}>Risk analysis</button><button onClick={()=>setPage('Recommendations')}>Recommendations</button><button onClick={()=>setPage('Simulator')}>What-If simulator</button></div>}{page==='Simulator' ? <Simulator/> : content}</main>
    </div>
  </div>
}
