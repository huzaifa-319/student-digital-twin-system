import umerImg from '../../umer.jpeg'
import type { PageName } from '../../types'
import { Avatar } from '../ui/Avatar'
import { Icon } from '../ui/Icon'

type HeaderProps = {
  page: PageName
  profileOpen: boolean
  onToggleSidebar: () => void
  onToggleProfile: () => void
  onLogout: () => void
}

export function Header({ page, profileOpen, onToggleSidebar, onToggleProfile, onLogout }: HeaderProps) {
  return (
    <header>
      <div className="header-left">
        <button className="menu-btn" onClick={onToggleSidebar}>
          <Icon name="menu" />
        </button>
        <div className="breadcrumb">
          <span>SDTS</span>
          <Icon name="arrow" size={14} />
          <b>{page}</b>
        </div>
      </div>
      <div className="header-actions">
        <div className="global-search">
          <Icon name="search" size={17} />
          <input placeholder="Search anything..." />
          <kbd>⌘ K</kbd>
        </div>
        <button className="notification">
          <Icon name="bell" />
          <i />
        </button>
        <div className="profile-wrap">
          <button className="profile-button" onClick={onToggleProfile}>
            <Avatar initials="UR" src={umerImg} alt="Dr. Umer Rashid" color="#142b4a" small />
            <span>
              <b>Dr. Umer Rashid</b>
              <small>System Administrator</small>
            </span>
            <Icon name="chevron" size={15} />
          </button>
          {profileOpen && (
            <div className="profile-menu">
              <button>
                <Icon name="settings" />
                Account settings
              </button>
              <button onClick={onLogout}>
                <Icon name="logout" />
                Sign out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  )
}
