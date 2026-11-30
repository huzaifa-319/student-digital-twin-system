import type { ReactNode } from 'react'
import type { IconName } from '../../types'
import { Icon } from './Icon'

type ButtonProps = {
  children: ReactNode
  icon?: IconName
  secondary?: boolean
  type?: 'button' | 'submit' | 'reset'
  onClick?: () => void
}

export function Button({ children, icon, secondary = false, type, onClick }: ButtonProps) {
  return (
    <button type={type} className={`btn ${secondary ? 'btn-secondary' : ''}`} onClick={onClick}>
      {icon && <Icon name={icon} size={16} />} {children}
    </button>
  )
}
