import type { ButtonHTMLAttributes, ReactNode } from 'react'
import styles from './PixelButton.module.css'

export type PixelButtonVariant = 'primary' | 'ghost' | 'danger'
export type PixelButtonSize = 'normal' | 'small'

interface PixelButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  children: ReactNode
  variant?: PixelButtonVariant
  size?: PixelButtonSize
  fullWidth?: boolean
}

export function buttonClassName(
  variant: PixelButtonVariant = 'primary',
  size: PixelButtonSize = 'normal',
  fullWidth = false,
): string {
  return [
    styles.button,
    styles[variant],
    size === 'small' ? styles.small : '',
    fullWidth ? styles.full : '',
  ]
    .filter(Boolean)
    .join(' ')
}

export function PixelButton({
  children,
  variant = 'primary',
  size = 'normal',
  fullWidth = false,
  className,
  type = 'button',
  ...rest
}: PixelButtonProps) {
  return (
    <button
      className={[buttonClassName(variant, size, fullWidth), className ?? '']
        .filter(Boolean)
        .join(' ')}
      type={type}
      {...rest}
    >
      {children}
    </button>
  )
}
