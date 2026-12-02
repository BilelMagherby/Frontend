export const STATUSES = ['To Do', 'In Progress', 'Review', 'Done']

export const STATUS_COLORS = { 'To Do': '#94a3b8', 'In Progress': '#3b82f6', Review: '#f59e0b', Done: '#10b981' }

export const PRIORITIES = ['Low', 'Normal', 'High', 'Urgent']

export const PRIORITY_COLORS = { Low: '#94a3b8', Normal: '#3b82f6', High: '#f59e0b', Urgent: '#ef4444' }

export const DEFAULT_CONFIG = {
  team: [],
  emails: {},
  ceoEmail: '',
  projects: [],
  w: { ontime: 35, target: 20, overdue: 15, volume: 30 },
  target: 10,
  credit: { name: '', list: '', tag: '', before: '' },
  logo: '/img/logo.png',
}

export const PAGES = [
  ['dash', 'dashboard', 'CEO Dashboard'],
  ['notices', 'bell', 'Announcement'],
  ['mails', 'mail', 'Mails'],
  ['meet', 'google-meet', 'Google Meet'],
  ['zoom', 'zoom', 'Zoom'],
  ['cal', 'calendar-clock', 'Calendar & Reminders'],
  ['kpi', 'analytics', 'KPI Analytics'],
  ['day', 'sun', 'My Day'],
  ['tasks', 'tasks', 'Tasks'],
  ['clickup', 'clickup', 'ClickUp'],
  ['projects', 'projects', 'Projects'],
  ['team', 'team', 'Team & KPIs'],
  ['hr', 'users', 'HR Management'],
  ['foodics', 'folder', 'Foodics Management'],
  ['roles', 'roles', 'Roles'],
  ['activity', 'database', 'Activity Log'],
]

export const ROLE_PERMISSION_PAGES = PAGES.filter(([key]) => !['roles', 'activity'].includes(key))

export const ALL_ROLE_PERMISSIONS = [...ROLE_PERMISSION_PAGES.map(([key]) => key), 'gulf', 'cashbank']

export const ROLE_PERMISSION_LABELS = Object.fromEntries([
  ...ROLE_PERMISSION_PAGES.map(([key, , label]) => [key, label]),
  ['gulf', 'Natheel Gulf'],
  ['cashbank', 'Cash & Bank'],
])

export const NATHEEL_KHALEEJ_PROJECTS = [
  { id: 'dani-square', name: 'Dani Square', color: '#0891b2' },
  { id: 'hajiss', name: 'Hajiss', color: '#b45309' },
  { id: 'bakeology', name: 'Bakeology', color: '#7c3aed' },
  { id: 'ghalia', name: 'Ghalia Chocolate (Ghalia)', color: '#db2777' },
  { id: 'yougoloun', name: 'Yougoloun', color: '#2563eb' },
]

export const GULF_INITIAL_NODES = [
  { id: 'natheel-gulf', name: 'Natheel Gulf', parent: null, color: '#d99b18' },
  { id: 'natheel-khaleej', name: 'Natheel Khaleej', parent: 'natheel-gulf', color: '#b45309' },
  { id: 'unfiled', name: 'Unfiled files', parent: 'natheel-gulf', color: '#94a3b8' },
  ...NATHEEL_KHALEEJ_PROJECTS.map(({ id, name, color }) => ({
    id,
    name,
    parent: 'natheel-khaleej',
    color,
  })),
]

export function ensureNatheelKhaleejStructure(nodes) {
  const nextNodes = nodes.map((node) => ({ ...node }))
  const nodesById = new Map(nextNodes.map((node) => [node.id, node]))

  if (!nodesById.has('natheel-gulf')) {
    const root = { ...GULF_INITIAL_NODES[0] }
    nextNodes.push(root)
    nodesById.set(root.id, root)
  } else {
    nodesById.get('natheel-gulf').parent = null
  }

  const khaleej = nodesById.get('natheel-khaleej')
  if (khaleej) {
    khaleej.name = 'Natheel Khaleej'
    khaleej.parent = 'natheel-gulf'
  } else {
    const parent = { ...GULF_INITIAL_NODES[1] }
    nextNodes.push(parent)
    nodesById.set(parent.id, parent)
  }

  for (const defaultNode of GULF_INITIAL_NODES.slice(2)) {
    const node = nodesById.get(defaultNode.id)
    if (node) {
      node.name = defaultNode.name
      node.parent = defaultNode.parent
      continue
    }

    const addedNode = { ...defaultNode }
    nextNodes.push(addedNode)
    nodesById.set(addedNode.id, addedNode)
  }

  const projectAliases = [
    { id: 'dani-square', pattern: /dani\s*square/i },
    { id: 'hajiss', pattern: /hajiss/i },
    { id: 'bakeology', pattern: /bakeology/i },
    { id: 'ghalia', pattern: /ghalia/i },
    { id: 'yougoloun', pattern: /yougoloun/i },
  ]
  for (const { id, pattern } of projectAliases) {
    for (const node of nextNodes) {
      if (
        node.id !== id &&
        ['natheel-gulf', 'natheel-khaleej'].includes(node.parent) &&
        pattern.test(node.name)
      ) {
        node.parent = id
      }
    }
  }

  return nextNodes
}
