import type { ReactNode } from 'react'
import { Link, type LinkProps } from 'react-router-dom'
import {
  buttonClassName,
  type PixelButtonSize,
  type PixelButtonVariant,
} from './PixelButton'

interface PixelLinkProps extends LinkProps {
  children: ReactNode
  variant?: PixelButtonVariant
  size?: PixelButtonSize
  fullWidth?: boolean
}

export function PixelLink({
  children,
  variant = 'primary',
  size = 'normal',
  fullWidth = false,
  className,
  ...rest
}: PixelLinkProps) {
  return (
    <Link
      className={[buttonClassName(variant, size, fullWidth), className ?? '']
        .filter(Boolean)
        .join(' ')}
      {...rest}
    >
      {children}
    </Link>
  )
}
