import { strToU8, zipSync } from 'fflate'
import { NATHEEL_KHALEEJ_PROJECTS } from './constants.js'

function safePathSegment(value) {
  const segment = String(value || '')
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_')
    .trim()
    .replace(/[. ]+$/g, '')
  if (!segment || segment === '.' || segment === '..') return 'Unnamed'
  return /^(con|prn|aux|nul|com\d|lpt\d)$/i.test(segment) ? `_${segment}` : segment
}

function getNodeTrail(nodeId, nodesById) {
  const trail = []
  const seen = new Set()
  let node = nodesById.get(nodeId)
  while (node && !seen.has(node.id)) {
    seen.add(node.id)
    trail.unshift(node)
    node = nodesById.get(node.parent)
  }
  return trail
}

function getArchiveFolder(asset, trail) {
  const khaleejIndex = trail.findIndex((node) => node.id === 'natheel-khaleej')
  if (khaleejIndex >= 0) {
    const projectTrail = trail.slice(khaleejIndex + 1)
    return [
      'Natheel Gulf Data Bank',
      'Natheel Khaleej',
      ...(projectTrail.length ? projectTrail.map((node) => safePathSegment(node.name)) : ['Shared files']),
    ]
  }

  if (asset.node === 'unfiled' || !trail.length || trail.length === 1) {
    return ['Natheel Gulf Data Bank', 'Unfiled files']
  }

  return [
    'Natheel Gulf Data Bank',
    'Other Data Bank Files',
    ...trail.filter((node) => node.id !== 'natheel-gulf').map((node) => safePathSegment(node.name)),
  ]
}

function uniqueArchivePath(folder, filename, usedPaths) {
  const safeName = safePathSegment(filename)
  const dot = safeName.lastIndexOf('.')
  const stem = dot > 0 ? safeName.slice(0, dot) : safeName
  const extension = dot > 0 ? safeName.slice(dot) : ''
  let name = safeName
  let index = 2
  let path = [...folder, name].join('/')
  while (usedPaths.has(path)) {
    name = `${stem} (${index})${extension}`
    path = [...folder, name].join('/')
    index += 1
  }
  usedPaths.add(path)
  return path
}

export async function buildNatheelGulfArchive({ assets, nodes, downloadFile }) {
  const nodesById = new Map(nodes.map((node) => [node.id, node]))
  const projectIds = new Set(NATHEEL_KHALEEJ_PROJECTS.map((project) => project.id))
  const files = Object.create(null)
  const usedPaths = new Set()
  const exportedAssets = []
  const projectFolders = NATHEEL_KHALEEJ_PROJECTS.map((project) => {
    const path = `Natheel Gulf Data Bank/Natheel Khaleej/${safePathSegment(project.name)}/`
    files[path] = new Uint8Array(0)
    return { id: project.id, name: project.name, path }
  })
  files['Natheel Gulf Data Bank/Natheel Khaleej/'] = new Uint8Array(0)

  for (const asset of assets) {
    const trail = getNodeTrail(asset.node, nodesById)
    const folder = getArchiveFolder(asset, trail)
    let archivePath = null

    if (asset.fileId) {
      archivePath = uniqueArchivePath(folder, asset.name || asset.id || 'file', usedPaths)
      try {
        const blob = await downloadFile(asset.fileId)
        files[archivePath] = new Uint8Array(await blob.arrayBuffer())
      } catch (error) {
        throw new Error(`Could not add "${asset.name || asset.id}" to the backup: ${error.message}`)
      }
    }

    const project = trail.find((node) => projectIds.has(node.id))
    exportedAssets.push({
      id: asset.id,
      fileId: asset.fileId || null,
      name: asset.name || '',
      description: asset.description || '',
      project: project?.name || (trail.some((node) => node.id === 'natheel-khaleej') ? 'Natheel Khaleej' : ''),
      nodePath: trail.map((node) => node.name),
      archivePath,
      security: asset.security || '',
      size: asset.size || '',
      uploadedBy: asset.uploadedBy || '',
      added: asset.added || '',
      type: asset.type || '',
      tags: Array.isArray(asset.tags) ? asset.tags : [],
    })
  }

  files['Natheel Gulf Data Bank/manifest.json'] = strToU8(
    JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        assetCount: assets.length,
        filesIncluded: exportedAssets.filter((asset) => asset.archivePath).length,
        projects: projectFolders,
        assets: exportedAssets,
      },
      null,
      2
    )
  )

  return zipSync(files, { level: 0 })
}
