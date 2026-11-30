import { nav } from '../../data/mockData'
import type { PageName } from '../../types'
import { Icon } from '../ui/Icon'

type SidebarProps = {
  page: PageName
  open: boolean
  onSelectPage: (page: PageName) => void
  onClose: () => void
}

export function Sidebar({ page, open, onSelectPage, onClose }: SidebarProps) {
  return (
    <>
      <aside className={`sidebar ${open ? 'open' : ''}`}>
        <div className="logo">
          <span>
            <Icon name="twin" size={21} />
          </span>
          <div>
            <b>SDTS</b>
            <small>Quaid-i-Azam University</small>
          </div>
        </div>
        <nav>
          {nav.map(([name, icon]) => (
            <button
              key={name}
              className={page === name ? 'active' : ''}
              onClick={() => {
                onSelectPage(name)
                onClose()
              }}
            >
              <Icon name={icon} />
              <span>{name}</span>
              {name === 'Analytics' && <i>12</i>}
            </button>
          ))}
        </nav>
        <div className="sidebar-help">
          <span>
            <Icon name="sparkle" size={18} />
          </span>
          <b>Need help?</b>
          <p>Visit the SDTS knowledge base.</p>
          <button>View documentation</button>
        </div>
      </aside>
      {open && <button className="mobile-overlay" onClick={onClose} />}
    </>
  )
}
