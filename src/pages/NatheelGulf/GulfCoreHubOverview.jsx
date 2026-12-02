import { Icon } from '../../components/ui/Icon.jsx'
import { Button } from '../../components/ui/Button.jsx'
import { NATHEEL_KHALEEJ_PROJECTS } from '../../utils/constants.js'

export function GulfCoreHubOverview({ assets = [], nodes = [], onOpenAssets, onExportAll, exporting = false }) {
  const nodeById = new Map(nodes.map((node) => [node.id, node]))
  const countProjectFiles = (projectId) => {
    const nodeIds = new Set([projectId])
    let foundChild = true
    while (foundChild) {
      foundChild = false
      for (const node of nodes) {
        if (nodeIds.has(node.parent) && !nodeIds.has(node.id)) {
          nodeIds.add(node.id)
          foundChild = true
        }
      }
    }
    return assets.filter((asset) => nodeIds.has(asset.node)).length
  }
  const projectStorage = NATHEEL_KHALEEJ_PROJECTS.map((project) => ({
    ...project,
    count: countProjectFiles(project.id),
  }))
  const maxProjectFiles = Math.max(...projectStorage.map((project) => project.count), 1)
  const recent = assets.slice(0, 6)
  const activity = Array.from({ length: 30 }, (_, index) => {
    const day = new Date()
    day.setHours(0, 0, 0, 0)
    day.setDate(day.getDate() - (29 - index))
    return assets.filter((asset) => {
      const added = new Date(asset.added)
      return !Number.isNaN(added.getTime()) && added.toDateString() === day.toDateString()
    }).length
  })
  const maxActivity = Math.max(...activity, 1)
  const bytes = assets.reduce((total, asset) => {
    const match = String(asset.size || '').match(/^([\d.]+)\s*(bytes?|kb|mb|gb)$/i)
    if (!match) return total
    const units = { byte: 1, bytes: 1, kb: 1024, mb: 1024 ** 2, gb: 1024 ** 3 }
    return total + Number(match[1]) * units[match[2].toLowerCase()]
  }, 0)
  const totalSize =
    bytes === 0
      ? '0 B'
      : bytes < 1024 ** 2
        ? `${(bytes / 1024).toFixed(1)} KB`
        : `${(bytes / 1024 ** 2).toFixed(1)} MB`
  const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000
  const recentlyAdded = assets.filter((asset) => {
    const added = new Date(asset.added).getTime()
    return !Number.isNaN(added) && added >= sevenDaysAgo
  }).length

  return (
    <section aria-labelledby="gulf-overview-title" className="gulf-overview">
      <header className="gulf-overview-heading">
        <div>
          <span className="gulf-eyebrow">
            <Icon name="dashboard" size={14} /> CORE HUB
          </span>
          <h1 id="gulf-overview-title">Natheel Gulf Data Bank</h1>
          <p>Natheel Khaleej and its five project file libraries.</p>
        </div>
        <div className="gulf-overview-actions">
          <Button disabled={exporting} onClick={onExportAll}>
            <Icon name="download" size={15} /> {exporting ? 'Preparing backup…' : 'Export all data & files'}
          </Button>
          <Button onClick={onOpenAssets}>
            <Icon name="folder" size={15} /> Browse files
          </Button>
        </div>
      </header>
      <div className="gulf-overview-metrics">
        <article className="gulf-overview-metric">
          <span className="gulf-overview-metric-icon blue">
            <Icon name="file-text" size={18} />
          </span>
          <span className="gulf-overview-metric-label">Files stored</span>
          <strong>{assets.length}</strong>
        </article>
        <article className="gulf-overview-metric">
          <span className="gulf-overview-metric-icon green">
            <Icon name="database" size={18} />
          </span>
          <span className="gulf-overview-metric-label">Total size</span>
          <strong>{totalSize}</strong>
        </article>
        <article className="gulf-overview-metric">
          <span className="gulf-overview-metric-icon violet">
            <Icon name="folder" size={18} />
          </span>
          <span className="gulf-overview-metric-label">Active projects</span>
          <strong>{NATHEEL_KHALEEJ_PROJECTS.length}</strong>
        </article>
        <article className="gulf-overview-metric">
          <span className="gulf-overview-metric-icon amber">
            <Icon name="clock" size={18} />
          </span>
          <span className="gulf-overview-metric-label">Added in the last 7 days</span>
          <strong>{recentlyAdded}</strong>
        </article>
      </div>
      <div className="gulf-overview-grid">
        <section className="gulf-overview-card">
          <div className="gulf-overview-card-heading">
            <div>
              <h2>Files by project</h2>
              <p>Documents stored in each project folder</p>
            </div>
            <Icon name="chart" size={18} />
          </div>
          <div className="gulf-storage-list">
            {projectStorage.map((project) => (
              <button className="gulf-storage-item" key={project.id} onClick={() => onOpenAssets(project.id)} type="button">
                <span className="gulf-storage-label">
                  <span>
                    <i style={{ background: project.color }} />
                    {project.name}
                  </span>
                  <b>{project.count} files</b>
                </span>
                <span className="gulf-storage-track">
                  <i style={{ width: `${(project.count / maxProjectFiles) * 100}%`, background: project.color }} />
                </span>
              </button>
            ))}
          </div>
        </section>
        <section className="gulf-overview-card gulf-file-types-card">
          <div className="gulf-overview-card-heading">
            <div>
              <h2>File types</h2>
              <p>Breakdown by format</p>
            </div>
            <Icon name="file-text" size={18} />
          </div>
          <div className="gulf-type-row">
            <span className="gulf-type-icon pdf">
              <Icon name="file-text" size={17} />
            </span>
            <span>PDF</span>
            <b>{assets.filter((asset) => asset.type === 'PDF').length}</b>
          </div>
          <div className="gulf-type-row">
            <span className="gulf-type-icon spreadsheet">
              <Icon name="table" size={17} />
            </span>
            <span>Other files</span>
            <b>{assets.filter((asset) => asset.type !== 'PDF').length}</b>
          </div>
        </section>
        <section className="gulf-overview-card gulf-activity-card">
          <div className="gulf-overview-card-heading">
            <div>
              <h2>Added, last 30 days</h2>
              <p>Asset activity over time</p>
            </div>
            <Icon name="chart" size={18} />
          </div>
          <div aria-label="File activity for the last 30 days" className="gulf-activity-chart" role="img">
            {activity.map((height, index) => (
              <i key={index} style={{ height: `${height ? Math.max(4, (height / maxActivity) * 100) : 0}%` }} />
            ))}
          </div>
          <div className="gulf-chart-axis">
            <span>30 days ago</span>
            <span>Today</span>
          </div>
        </section>
        <section className="gulf-overview-card gulf-recent-card">
          <div className="gulf-overview-card-heading">
            <div>
              <h2>Recent files</h2>
              <p>Latest files added to the Data Bank</p>
            </div>
            <Button className="gulf-recent-link" onClick={onOpenAssets}>
              View all <Icon name="arrow-right" size={14} />
            </Button>
          </div>
          <div className="gulf-recent-list">
            {recent.map((asset) => (
              <button className="gulf-recent-file" key={asset.id} onClick={() => onOpenAssets(asset.node || 'natheel-gulf')} type="button">
                <span className={`gulf-file-type ${asset.type === 'PDF' ? 'pdf' : 'sheet'}`}>
                  <Icon name="file-text" size={17} />
                </span>
                <span className="gulf-recent-file-main">
                  <b dir="auto" title={asset.name}>
                    {asset.name}
                  </b>
                  <small>
                    {nodeById.get(asset.node)?.name || 'Natheel Gulf'} · {asset.size} · {asset.added}
                  </small>
                </span>
                <Icon className="gulf-recent-chevron" name="chevron-right" size={15} />
              </button>
            ))}
          </div>
        </section>
      </div>
      <footer className="gulf-footnote">
        <Icon name="lock" size={14} /> Protected by an access code. Labels such as Confidential describe a file; they do not hide it.
      </footer>
    </section>
  )
}

