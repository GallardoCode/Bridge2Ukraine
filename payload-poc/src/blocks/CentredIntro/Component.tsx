import type { CentredIntroBlock } from '@/payload-types'
import { Buttons } from '@/components/Button'
import { Details } from '@/components/Details'

export const CentredIntro = ({ block }: { block: CentredIntroBlock }) => (
  <div className="volunteer-hero">
    <h2>{block.heading}</h2>
    {block.text && <p>{block.text}</p>}
    <Details lines={block.details} className="volunteer-contact-info" />
    <Buttons buttons={block.buttons} />
  </div>
)
