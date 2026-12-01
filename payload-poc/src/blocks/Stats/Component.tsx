import type { StatsBlock } from '@/payload-types'
import { toImage } from '@/lib/media'

export const Stats = ({ block }: { block: StatsBlock }) => {
  const map = toImage(block.mapImage)
  return (
    <section className="numbers-section">
      <div className="section-container">
        <div className="journey-header">
          {block.eyebrow && <span className="subtitle">{block.eyebrow}</span>}
          <h2>{block.heading}</h2>
          {block.lead && <p className="journey-lead">{block.lead}</p>}
        </div>
        <div className="infographic-grid bento-journey-layout">
          {map && (
            <div className="info-card bento-map">
              <img src={map.src} alt={map.alt} className="journey-map" loading="lazy" />
            </div>
          )}
          {block.items?.map((item, i) => (
            <div className={`info-card metric-card${item.highlight ? ' highlight' : ''}`} key={item.id ?? i}>
              <span className="stat-number">{item.value}</span>
              <span className="stat-label">{item.label}</span>
              {item.description && <p className="stat-desc">{item.description}</p>}
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
