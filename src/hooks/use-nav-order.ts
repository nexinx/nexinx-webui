import {
  FlowerIcon,
  LayoutDashboardIcon,
  MapPinnedIcon,
  PackageIcon,
  RadioTowerIcon,
  ServerIcon,
  TabletIcon,
  UsersIcon,
  type LucideIcon,
} from 'lucide-react'
import { useSyncExternalStore } from 'react'

import { loadPref, savePref } from '@/lib/storage'
import { tk } from '@/i18n'

export interface NavItem {
  title: string
  to: string
  icon: LucideIcon
  adminOnly?: boolean
  /** Other routes that belong to this section (keep it highlighted there). */
  also?: string[]
}

/** Sidebar menu in its default order. */
export const NAV: NavItem[] = [
  { title: tk('Dashboard'), to: '/dashboard', icon: LayoutDashboardIcon },
  { title: tk('Templates'), to: '/templates', icon: FlowerIcon },
  { title: tk('Products'), to: '/products', icon: PackageIcon },
  { title: tk('Labels'), to: '/labels', icon: TabletIcon, also: ['/scan'] },
  { title: tk('Areas'), to: '/areas', icon: MapPinnedIcon },
  { title: tk('Racks'), to: '/racks', icon: ServerIcon },
  { title: tk('Base stations'), to: '/stations', icon: RadioTowerIcon },
  { title: tk('Users'), to: '/users', icon: UsersIcon, adminOnly: true },
]

const DEFAULT_ORDER = NAV.map((i) => i.to)
const ORDER_PREF = 'nav-order'

// One shared order for the sidebar and Settings, so a reset shows up immediately everywhere.
let order: string[] = (() => {
  const saved = loadPref<string[]>(ORDER_PREF, DEFAULT_ORDER)
  return Array.isArray(saved) ? saved : DEFAULT_ORDER
})()
const listeners = new Set<() => void>()

function setOrder(next: string[]) {
  order = next
  savePref(ORDER_PREF, next)
  listeners.forEach((l) => l())
}

// Reordering is switched on in Settings; off by default so the menu can't be moved by accident.
const EDIT_PREF = 'nav-reorder'
let editable: boolean = loadPref<boolean>(EDIT_PREF, false) === true

function setEditable(next: boolean) {
  editable = next
  savePref(EDIT_PREF, next)
  listeners.forEach((l) => l())
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** NAV in the saved order; items the saved order doesn't know keep their default place at the end. */
function sortNav(keys: string[]): NavItem[] {
  const pos = (to: string) => {
    const i = keys.indexOf(to)
    return i === -1 ? keys.length + DEFAULT_ORDER.indexOf(to) : i
  }
  return [...NAV].sort((a, b) => pos(a.to) - pos(b.to))
}

/** Sidebar menu order: changed by drag and drop (or Alt+arrow keys), remembered in this browser. */
export function useNavOrder() {
  const keys = useSyncExternalStore(subscribe, () => order)
  const items = sortNav(keys)
  /** Put [from] before or after [target]. */
  const move = (from: string, target: string, after: boolean) => {
    if (from === target) return
    const next = items.map((i) => i.to).filter((k) => k !== from)
    next.splice(next.indexOf(target) + (after ? 1 : 0), 0, from)
    setOrder(next)
  }
  const customized = items.some((item, i) => item.to !== DEFAULT_ORDER[i])
  /** Drag and drop / Alt+arrow reordering switched on (Settings → Menu). */
  const canReorder = useSyncExternalStore(subscribe, () => editable)
  return { items, move, reset: () => setOrder(DEFAULT_ORDER), customized, canReorder, setCanReorder: setEditable }
}
