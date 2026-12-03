import { useState } from 'react'

import { cn } from '../../lib/cn'
import { initialsOf } from '../../lib/initials'

interface AvatarProps {
  name: string
  image?: string | null | undefined
  className?: string
}

/**
 * Circular user badge that renders a plain image with an initials fallback,
 * keeping Radix primitives off the authenticated application shell (PLAN.md §5.5).
 */
export function Avatar({ name, image, className }: AvatarProps) {
  const [failedImage, setFailedImage] = useState<string | null>(null)
  const hasImage = image !== null && image !== undefined && image !== '' && failedImage !== image
  return (
    <span
      className={cn(
        'inline-flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-brand-100 text-xs font-semibold text-brand-800 dark:bg-brand-900/60 dark:text-brand-100',
        className,
      )}
    >
      {hasImage ? (
        <img
          src={image}
          alt=""
          className="size-full object-cover"
          onError={() => {
            setFailedImage(image)
          }}
        />
      ) : (
        <span aria-hidden="true">{initialsOf(name)}</span>
      )}
    </span>
  )
}
