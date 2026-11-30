type AvatarProps = {
  initials: string
  color?: string
  small?: boolean
  src?: string
  alt?: string
}

export function Avatar({ initials, color = '#2563eb', small = false, src, alt }: AvatarProps) {
  if (src) {
    return (
      <img
        className={`avatar ${small ? 'avatar-sm' : ''}`}
        src={src}
        alt={alt ?? initials}
        width={small ? 34 : 56}
        height={small ? 34 : 56}
        style={{ display: 'block', objectFit: 'cover' }}
      />
    )
  }

  return (
    <span className={`avatar ${small ? 'avatar-sm' : ''}`} style={{ background: color }}>
      {initials}
    </span>
  )
}
