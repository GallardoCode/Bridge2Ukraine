import type { FeatureCardsBlock } from '@/payload-types'
import { toImage } from '@/lib/media'

export const FeatureCards = ({ block }: { block: FeatureCardsBlock }) => {
  const image = toImage(block.image)
  return (
    <section className="sustainability-section">
      <div className="section-container">
        <div className="sustainability-header">
          {block.eyebrow && <span className="subtitle">{block.eyebrow}</span>}
          <h2>{block.heading}</h2>
          {block.lead && <p className="sustainability-lead">{block.lead}</p>}
        </div>
        <div className="sustainability-grid">
          {block.cards?.map((card, i) => (
            <div className="sustainability-card" key={card.id ?? i}>
              <h3>{card.title}</h3>
              <p>{card.text}</p>
            </div>
          ))}
        </div>
        {image && (
          <div className="sustainability-infographic-wrapper">
            <img src={image.src} alt={image.alt} className="sustainability-infographic-img" loading="lazy" />
          </div>
        )}
      </div>
    </section>
  )
}
