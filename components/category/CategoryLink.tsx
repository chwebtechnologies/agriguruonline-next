"use client"

import Link from '@/components/ui/FastLink'

interface CategoryLinkProps {
  href: string
  baseClassName?: string
  activeClassName?: string
  inactiveClassName?: string
  isActive?: boolean
  children: React.ReactNode
  onClick?: () => void
}

export default function CategoryLink({ 
  href, 
  baseClassName = "", 
  activeClassName = "", 
  inactiveClassName = "", 
  isActive = false, 
  children, 
  onClick 
}: CategoryLinkProps) {
  return (
    <Link 
      href={href}
      onClick={onClick} 
      className={`${baseClassName} ${isActive ? activeClassName : inactiveClassName}`}
    >
      {children}
    </Link>
  )
}

