import type { ButtonRowBlock } from '@/payload-types'
import { Buttons } from '@/components/Button'

export const ButtonRow = ({ block }: { block: ButtonRowBlock }) => (
  <div className={`narrow-container button-row${block.divider ? ' donation-extra-actions' : ''}`}>
    {block.intro && <p>{block.intro}</p>}
    <Buttons buttons={block.buttons} />
  </div>
)
