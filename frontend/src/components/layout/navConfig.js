import {
  LayoutGrid,
  Activity,
  Map as MapIcon,
  Coins,
  KeyRound,
  BookOpen,
  Cpu,
  Info,
  Mail,
} from 'lucide-react'

// Navigation only lists routes that already exist in App.jsx.
export const NAV_GROUPS = [
  {
    label: 'Network',
    items: [
      { to: '/', label: 'Overview', icon: LayoutGrid, end: true },
      { to: '/dashboard', label: 'Live Dashboard', icon: Activity },
      { to: '/map', label: 'Network Map', icon: MapIcon },
    ],
  },
  {
    label: 'Operator',
    items: [
      { to: '/tokenization', label: 'Node & Rewards', icon: Coins },
      { to: '/api-keys', label: 'API Keys', icon: KeyRound },
    ],
  },
  {
    label: 'Developers',
    items: [{ to: '/docs', label: 'API Docs', icon: BookOpen }],
  },
  {
    label: 'Company',
    items: [
      { to: '/product', label: 'Devices', icon: Cpu, aliases: ['/network'] },
      { to: '/about', label: 'About', icon: Info },
      { to: '/contact', label: 'Contact', icon: Mail },
    ],
  },
]

// Primary destinations for the mobile tab bar.
export const MOBILE_TABS = [
  { to: '/', label: 'Overview', icon: LayoutGrid, end: true },
  { to: '/dashboard', label: 'Live', icon: Activity },
  { to: '/map', label: 'Map', icon: MapIcon },
  { to: '/tokenization', label: 'Rewards', icon: Coins },
]

export const ROUTE_META = {
  '/': { section: 'Network', title: 'Overview' },
  '/dashboard': { section: 'Network', title: 'Live Dashboard' },
  '/map': { section: 'Network', title: 'Network Map' },
  '/tokenization': { section: 'Operator', title: 'Node & Rewards' },
  '/api-keys': { section: 'Operator', title: 'API Keys' },
  '/docs': { section: 'Developers', title: 'API Docs' },
  '/product': { section: 'Company', title: 'Devices' },
  '/network': { section: 'Company', title: 'Devices' },
  '/about': { section: 'Company', title: 'About' },
  '/contact': { section: 'Company', title: 'Contact' },
  '/login': { section: 'Operator', title: 'Log in' },
  '/signup': { section: 'Operator', title: 'Create account' },
  '/simulate': { section: 'Developers', title: 'Device Simulator' },
}

export function isItemActive(item, pathname) {
  if (item.end) return pathname === item.to
  if (pathname === item.to || pathname.startsWith(`${item.to}/`)) return true
  return (item.aliases || []).includes(pathname)
}