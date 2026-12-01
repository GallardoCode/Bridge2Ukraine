import { RichText } from '@payloadcms/richtext-lexical/react'
import type { ActionCentreBlock } from '@/payload-types'
import { Button } from '@/components/Button'

export const ActionCentre = ({ block }: { block: ActionCentreBlock }) => (
  <section id={block.anchor || undefined} className="action-centre-section">
    <div className="section-container">
      {block.eyebrow && <span className="subtitle">{block.eyebrow}</span>}
      <h2>{block.heading}</h2>
      <div className="top-actions-grid">
        {block.cards?.map((card, i) => (
          <div className="action-panel-card" key={card.id ?? i}>
            <h3>{card.title}</h3>
            {card.body && <RichText data={card.body} disableContainer />}
            {card.perks && (
              <div className="perks-sub-box">
                <RichText data={card.perks} disableContainer />
              </div>
            )}
            <Button {...card.link} />
          </div>
        ))}
      </div>
      {block.banner?.title && (
        <div className="bottom-full-action bank-donation-block">
          <div className="full-action-content">
            <h3>{block.banner.title}</h3>
            {block.banner.text && <p>{block.banner.text}</p>}
          </div>
          <div className="bank-action-buttons">
            {block.banner.buttons?.map((b, i) => <Button key={b.id ?? i} {...b} />)}
          </div>
        </div>
      )}
    </div>
  </section>
)
