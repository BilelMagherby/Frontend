import { Icon } from '../ui/Icon.jsx'
import { NATHEEL_KHALEEJ_PROJECTS } from '../../utils/constants.js'

export function NatheelGulfNav({ id, open, onToggle, page, selectedNode, onSelectRoot, onSelect, mobile = false }) {
  return (
    <div className={`natheel-gulf-nav${mobile ? ' mobile-natheel-gulf-nav' : ''}`}>
      <div className={`natheel-gulf-trigger${page === 'gulf' ? ' on' : ''}`}>
        <button aria-current={page === 'gulf' ? 'page' : undefined} className="natheel-gulf-main" onClick={onSelectRoot} type="button">
          <span className="natheel-gulf-icon"><Icon name="database" size={18} /></span>
          <span className="natheel-gulf-label">Natheel Gulf Data Bank</span>
        </button>
        <button aria-controls={id} aria-expanded={open} aria-label={`${open ? 'Collapse' : 'Expand'} Natheel Gulf sections`} className="natheel-gulf-toggle" onClick={onToggle} type="button">
          <Icon className={`natheel-gulf-chevron${open ? ' expanded' : ''}`} name="chevron-right" size={14} />
        </button>
      </div>
      {open && (
        <div aria-label="Natheel Gulf Data Bank sections" className="natheel-gulf-sections" id={id}>
          <button
            aria-current={selectedNode === 'natheel-khaleej' ? 'location' : undefined}
            className={`natheel-gulf-section natheel-gulf-parent${selectedNode === 'natheel-khaleej' ? ' on' : ''}`}
            onClick={() => onSelect('natheel-khaleej')}
            type="button"
          >
            <span className="natheel-gulf-project-icon" style={{ '--project-color': '#b45309' }}><Icon name="folder" size={13} /></span>
            <span className="natheel-gulf-project-name">Natheel Khaleej</span>
            <Icon className="natheel-gulf-project-chevron" name="chevron-right" size={13} />
          </button>
          <span className="natheel-gulf-sections-label">Projects</span>
          {NATHEEL_KHALEEJ_PROJECTS.map((project) => {
            const selected = project.id === selectedNode
            return (
              <button
                aria-current={selected ? 'location' : undefined}
                className={`natheel-gulf-section${selected ? ' on' : ''}`}
                key={project.id}
                onClick={() => onSelect(project.id)}
                title={`Browse files for ${project.name}`}
                type="button"
              >
                <span className="natheel-gulf-project-icon" style={{ '--project-color': project.color }}><Icon name="folder" size={13} /></span>
                <span className="natheel-gulf-project-name">{project.name}</span>
                <Icon className="natheel-gulf-project-chevron" name="chevron-right" size={13} />
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
