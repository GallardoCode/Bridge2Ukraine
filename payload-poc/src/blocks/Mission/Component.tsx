import type { MissionBlock } from '@/payload-types'

export const Mission = ({ block }: { block: MissionBlock }) => (
  <section className="mission-statement">
    <div className="narrow-container">
      {block.eyebrow && <span className="subtitle gold">{block.eyebrow}</span>}
      <h2>{block.heading}</h2>
      {block.text && <p>{block.text}</p>}
      {block.quote && <blockquote className="quote-line">{block.quote}</blockquote>}
    </div>
  </section>
)
